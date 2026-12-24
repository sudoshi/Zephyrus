import base64
import json

import httpx
import respx
from fastapi.testclient import TestClient

from app.main import app
from app.routers.voice import pcm16_to_wav

GEMINI = "https://generativelanguage.googleapis.com"
OLLAMA = "http://test-ollama"


def _clear_settings(monkeypatch, **env):
    defaults = {
        "OLLAMA_BASE_URL": OLLAMA,
        "EDDY_OLLAMA_MODEL": "medgemma",
        "EDDY_ALLOW_CLOUD": "true",
        "GEMINI_API_KEY": "AIzaSy-test-key",
        "GEMINI_BASE_URL": GEMINI,
        "EDDY_GEMINI_FAST_MODEL": "gemini-2.5-flash",
        "EDDY_GEMINI_DEEP_MODEL": "gemini-2.5-pro",
        "EDDY_GEMINI_TTS_MODEL": "gemini-2.5-flash-preview-tts",
        "EDDY_PIPER_TTS_URL": "",
        "EDDY_PHI_DETECTION_ENABLED": "false",
        "EDDY_WARMUP_ON_STARTUP": "false",
    }
    defaults.update(env)
    for k, v in defaults.items():
        monkeypatch.setenv(k, v)
    from app.config import get_settings

    get_settings.cache_clear()


@respx.mock
def test_gemini_chat_routes_fast_and_deep_models_with_cost(monkeypatch):
    _clear_settings(monkeypatch)
    route = respx.post(f"{GEMINI}/v1beta/models/gemini-2.5-pro:generateContent").mock(
        return_value=httpx.Response(
            200,
            json={
                "candidates": [{"content": {"parts": [{"text": "Deep operational analysis complete."}]}}],
                "usageMetadata": {"promptTokenCount": 400, "candidatesTokenCount": 120},
            },
        )
    )

    with TestClient(app) as client:
        resp = client.post(
            "/eddy/chat",
            json={
                "message": "Analyze multi-unit discharge bottleneck",
                "surface": "command_center",
                "mode": "deep",
                "provider_policy": {"provider_type": "gemini", "mode": "cloud_first", "model": "gemini-2.5-flash"},
            },
        )

    assert resp.status_code == 200
    assert route.called
    body = resp.json()
    assert body["provider"] == "gemini"
    assert body["model"] == "gemini-2.5-pro"
    assert body["tokens_in"] == 400
    assert body["tokens_out"] == 120
    assert body["cost_usd"] > 0


@respx.mock
def test_gemini_stream_emits_tokens_and_falls_back_to_ollama_on_429(monkeypatch):
    _clear_settings(monkeypatch)
    respx.post(f"{GEMINI}/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse").mock(
        return_value=httpx.Response(429, text="rate limited")
    )
    respx.post(f"{OLLAMA}/api/chat").mock(
        return_value=httpx.Response(
            200,
            content=b'{"message":{"content":"Local fallback worked."}}\n{"done":true,"prompt_eval_count":10,"eval_count":4}\n',
        )
    )

    final = None
    with TestClient(app) as client:
        with client.stream(
            "POST",
            "/eddy/chat/stream",
            json={
                "message": "Check net beds",
                "surface": "rtdc",
                "provider_policy": {"provider_type": "gemini", "mode": "cloud_first"},
            },
        ) as resp:
            assert resp.status_code == 200
            for line in resp.iter_lines():
                if line.startswith("data: ") and line[6:] != "[DONE]":
                    obj = json.loads(line[6:])
                    if obj.get("complete"):
                        final = obj

    assert final is not None
    assert final["provider"] == "ollama"
    assert final["fallback_reason"] == "provider_rate_limited"
    assert final["clean_reply"] == "Local fallback worked."


@respx.mock
def test_gemini_hd_tts_wraps_pcm16_in_valid_wav_and_transcribe_returns_text(monkeypatch):
    _clear_settings(monkeypatch)
    raw_pcm = b"\x00\x01" * 160
    wav = pcm16_to_wav(raw_pcm)
    assert wav[:4] == b"RIFF"
    assert wav[8:12] == b"WAVE"

    respx.post(f"{GEMINI}/v1beta/models/gemini-2.5-flash-preview-tts:generateContent").mock(
        return_value=httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "inlineData": {
                                        "mimeType": "audio/L16;codec=pcm;rate=24000",
                                        "data": base64.b64encode(raw_pcm).decode(),
                                    }
                                }
                            ]
                        }
                    }
                ]
            },
        )
    )

    respx.post(f"{GEMINI}/v1beta/models/gemini-2.5-flash:generateContent").mock(
        return_value=httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Flag the imaging barrier on 3 West."}]}}]},
        )
    )

    with TestClient(app) as client:
        tts_resp = client.post("/eddy/tts", json={"text": "House capacity is steady.", "voice": "Charon"})
        assert tts_resp.status_code == 200
        assert tts_resp.headers["content-type"].startswith("audio/wav")
        assert tts_resp.content[:4] == b"RIFF"

        stt_resp = client.post(
            "/eddy/transcribe",
            json={"audio_base64": base64.b64encode(b"fake-audio-bytes-123456").decode(), "mime_type": "audio/webm"},
        )
        assert stt_resp.status_code == 200
        assert stt_resp.json()["text"] == "Flag the imaging barrier on 3 West."


@respx.mock
def test_local_piper_tts_is_preferred_when_configured(monkeypatch):
    _clear_settings(monkeypatch, EDDY_PIPER_TTS_URL="http://piper-local:5000/tts", GEMINI_API_KEY="")
    respx.post("http://piper-local:5000/tts").mock(
        return_value=httpx.Response(200, content=pcm16_to_wav(b"\x00\x00" * 64), headers={"content-type": "audio/wav"})
    )

    with TestClient(app) as client:
        resp = client.post("/eddy/tts", json={"text": "Net beds is negative four."})
        assert resp.status_code == 200
        assert resp.headers.get("x-eddy-voice-provider") == "piper"
        assert resp.content[:4] == b"RIFF"
