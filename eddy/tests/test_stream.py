import json

import httpx
import respx
from fastapi.testclient import TestClient

from app.main import app

OLLAMA = "http://test-ollama"


def _settings_env(monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", OLLAMA)
    monkeypatch.setenv("EDDY_OLLAMA_MODEL", "medgemma")
    monkeypatch.setenv("EDDY_ALLOW_CLOUD", "false")
    monkeypatch.setenv("EDDY_WARMUP_ON_STARTUP", "false")
    from app.config import get_settings

    get_settings.cache_clear()


def _ndjson(*objs) -> bytes:
    return ("\n".join(json.dumps(o) for o in objs)).encode()


@respx.mock
def test_stream_emits_tokens_then_a_complete_event_with_the_proposal(monkeypatch):
    _settings_env(monkeypatch)
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Flagging the imaging barrier. "}},
                {"message": {"content": '<propose_action>{"action_type":"flag_barrier","title":"Imaging delay","params":{"unit":"4E"},"rationale":"held discharges","runner_up":"escalate"}</propose_action>'}},
                {"done": True},
            ),
        )
    )

    payload = {
        "message": "Flag the imaging barrier on 4 East.",
        "surface": "rtdc",
        "provider_policy": {"provider_type": "ollama", "mode": "local_only", "model": "medgemma"},
        "allowed_actions": ["flag_barrier", "propose_surge_plan"],
    }

    tokens = 0
    final = None
    with TestClient(app) as client:
        with client.stream("POST", "/eddy/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if not line.startswith("data: "):
                    continue
                data = line[6:]
                if data == "[DONE]":
                    break
                obj = json.loads(data)
                if "token" in obj:
                    tokens += 1
                if obj.get("complete"):
                    final = obj

    assert tokens >= 1
    assert final is not None
    # The <propose_action> block is stripped from the clean reply and parsed out.
    assert "propose_action" not in final["clean_reply"]
    assert final["proposed_action"]["action_type"] == "flag_barrier"
    assert final["proposed_action"]["params"]["unit"] == "4E"


@respx.mock
def test_stream_emits_token_counts_and_blocks_phi_from_cloud(monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", OLLAMA)
    monkeypatch.setenv("EDDY_OLLAMA_MODEL", "medgemma")
    monkeypatch.setenv("EDDY_ALLOW_CLOUD", "true")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    monkeypatch.setenv("EDDY_WARMUP_ON_STARTUP", "false")
    from app.config import get_settings

    get_settings.cache_clear()

    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Handled locally."}},
                {"done": True, "prompt_eval_count": 42, "eval_count": 7},
            ),
        )
    )

    payload = {
        "message": "Patient SSN 123-45-6789 needs placement",
        "surface": "rtdc",
        "provider_policy": {"provider_type": "anthropic", "mode": "cloud_first", "model": "claude-sonnet-4-6"},
    }

    final = None
    with TestClient(app) as client:
        with client.stream("POST", "/eddy/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if line.startswith("data: ") and line[6:] != "[DONE]":
                    obj = json.loads(line[6:])
                    if obj.get("complete"):
                        final = obj

    assert final is not None
    assert final["provider"] == "ollama"
    assert final["fallback_reason"] == "phi_detected"
    assert final["sanitizer_redaction_count"] >= 1
    assert final["tokens_in"] == 42
    assert final["tokens_out"] == 7


@respx.mock
def test_stream_falls_back_to_local_when_cloud_fails_before_first_token(monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", OLLAMA)
    monkeypatch.setenv("EDDY_OLLAMA_MODEL", "medgemma")
    monkeypatch.setenv("EDDY_ALLOW_CLOUD", "true")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-test")
    monkeypatch.setenv("EDDY_PHI_DETECTION_ENABLED", "false")
    monkeypatch.setenv("EDDY_WARMUP_ON_STARTUP", "false")
    from app.config import get_settings
    from app.routing.chat_adapters import ChatStreamEvent

    get_settings.cache_clear()

    class FailingAnthropic:
        def __init__(self, **kwargs):
            pass

        async def stream(self, req):
            yield ChatStreamEvent(kind="error", payload={"message": "rate limited", "error_class": "provider_rate_limited"})

    monkeypatch.setattr("app.routers.eddy.AnthropicMessagesAdapter", FailingAnthropic)
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Local fallback answer."}},
                {"done": True, "prompt_eval_count": 30, "eval_count": 5},
            ),
        )
    )

    payload = {
        "message": "Summarize house pressure.",
        "surface": "command_center",
        "provider_policy": {"provider_type": "anthropic", "mode": "cloud_first", "model": "claude-sonnet-4-6"},
    }

    final = None
    with TestClient(app) as client:
        with client.stream("POST", "/eddy/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if line.startswith("data: ") and line[6:] != "[DONE]":
                    obj = json.loads(line[6:])
                    if obj.get("complete"):
                        final = obj

    assert final is not None
    assert final["provider"] == "ollama"
    assert final["fallback_reason"] == "provider_rate_limited"
    assert final["clean_reply"] == "Local fallback answer."


@respx.mock
def test_stream_holds_back_structured_tags_and_emits_drafts_and_followups(monkeypatch):
    _settings_env(monkeypatch)
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Prepared your handoff. <draft_ca"}},
                {"message": {"content": 'rd>{"kind":"shift_handoff","subject":"Night SBAR","body":"Net beds -2."}</draft_card>'}},
                {"message": {"content": '<followups>["Check freshness","Draft huddle brief"]</followups>'}},
                {"done": True, "prompt_eval_count": 20, "eval_count": 15},
            ),
        )
    )

    emitted = []
    final = None
    with TestClient(app) as client:
        with client.stream(
            "POST",
            "/eddy/chat/stream",
            json={
                "message": "Draft a shift handoff",
                "surface": "command_center",
                "provider_policy": {"provider_type": "ollama", "mode": "local_only", "model": "medgemma"},
            },
        ) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if line.startswith("data: ") and line[6:] != "[DONE]":
                    obj = json.loads(line[6:])
                    if "token" in obj:
                        emitted.append(obj["token"])
                    if obj.get("complete"):
                        final = obj

    assert "<draft_card" not in "".join(emitted)
    assert "<followups" not in "".join(emitted)
    assert final is not None
    assert final["clean_reply"] == "Prepared your handoff."
    assert len(final["drafts"]) == 1
    assert final["drafts"][0]["kind"] == "shift_handoff"
    assert final["follow_ups"] == ["Check freshness", "Draft huddle brief"]


@respx.mock
def test_stream_blocks_cloud_egress_and_falls_back_to_local_when_phi_present(monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", OLLAMA)
    monkeypatch.setenv("EDDY_OLLAMA_MODEL", "medgemma")
    monkeypatch.setenv("EDDY_ALLOW_CLOUD", "true")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-key")
    monkeypatch.setenv("EDDY_PHI_DETECTION_ENABLED", "true")
    monkeypatch.setenv("EDDY_PHI_BLOCK_ON_DETECTION", "true")
    monkeypatch.setenv("EDDY_WARMUP_ON_STARTUP", "false")
    from app.config import get_settings

    get_settings.cache_clear()

    anthropic_route = respx.post("https://api.anthropic.com/v1/messages").mock(
        return_value=httpx.Response(500, json={"error": "should_never_be_called"})
    )
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Handled locally."}},
                {"done": True},
            ),
        )
    )

    payload = {
        "message": "Check discharge barrier for MRN 987654321.",
        "surface": "rtdc",
        "provider_policy": {"provider_type": "anthropic", "mode": "cloud_preferred", "model": "claude-sonnet-4-6"},
    }

    final = None
    with TestClient(app) as client:
        with client.stream("POST", "/eddy/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if not line.startswith("data: "):
                    continue
                data = line[6:]
                if data == "[DONE]":
                    break
                obj = json.loads(data)
                if obj.get("complete"):
                    final = obj

    assert anthropic_route.called is False
    assert final is not None
    assert final["provider"] == "ollama"
    assert final["fallback_reason"] == "phi_detected"
    assert final["sanitizer_redaction_count"] >= 1


@respx.mock
def test_stream_blocks_cloud_egress_when_phi_is_in_live_context(monkeypatch):
    monkeypatch.setenv("OLLAMA_BASE_URL", OLLAMA)
    monkeypatch.setenv("EDDY_OLLAMA_MODEL", "medgemma")
    monkeypatch.setenv("EDDY_ALLOW_CLOUD", "true")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-ant-test-key")
    monkeypatch.setenv("EDDY_PHI_DETECTION_ENABLED", "true")
    monkeypatch.setenv("EDDY_PHI_BLOCK_ON_DETECTION", "true")
    monkeypatch.setenv("EDDY_WARMUP_ON_STARTUP", "false")
    from app.config import get_settings

    get_settings.cache_clear()

    anthropic_route = respx.post("https://api.anthropic.com/v1/messages").mock(
        return_value=httpx.Response(500, json={"error": "should_never_be_called"})
    )
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=_ndjson(
                {"message": {"content": "Safe local response."}},
                {"done": True},
            ),
        )
    )

    payload = {
        "message": "Summarize current unit strain.",
        "surface": "rtdc",
        "live_context": {"headline": "Patient SSN 123-45-6789 waiting in ED"},
        "provider_policy": {"provider_type": "anthropic", "mode": "cloud_preferred", "model": "claude-sonnet-4-6"},
    }

    final = None
    with TestClient(app) as client:
        with client.stream("POST", "/eddy/chat/stream", json=payload) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if not line.startswith("data: "):
                    continue
                data = line[6:]
                if data == "[DONE]":
                    break
                obj = json.loads(data)
                if obj.get("complete"):
                    final = obj

    assert anthropic_route.called is False
    assert final is not None
    assert final["provider"] == "ollama"
    assert final["fallback_reason"] == "phi_detected"
