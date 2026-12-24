"""Subsystem B — Eddy agent (local autonomous tool-loop).

Phase 0 was a stub. This wires the real LOCAL agent turn: a bounded Anthropic-
Messages tool-calling loop (`app.agent.local_loop`) over the Anthropic-compatible
proxy (LiteLLM -> Ollama), dispatching tool calls to the Laravel scoped-token
callback that DRAFTS `ops.actions` (Eddy proposes, a human approves). Gated by
`EDDY_AGENT_LOCAL_ACTIONS_ENABLED`; when off, the turn stays an inert stub. The
frontier path (Claude Agent SDK) + Reverb streaming + a queue land in later phases.
"""

from __future__ import annotations

import time

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.agent.local_loop import LocalAgentLoop, make_laravel_dispatcher
from app.config import get_settings

router = APIRouter(prefix="/agent", tags=["eddy-agent"])

# Bounded TTL session registry (evicts expired sessions and caps memory usage).
_SESSION_TTL_SECONDS = 900
_MAX_SESSIONS = 128
_SESSIONS: dict[str, dict] = {}


def _evict_expired_sessions() -> None:
    now = time.monotonic()
    expired = [sid for sid, rec in _SESSIONS.items() if now - float(rec.get("_created_monotonic", 0.0)) > _SESSION_TTL_SECONDS]
    for sid in expired:
        _SESSIONS.pop(sid, None)
    while len(_SESSIONS) >= _MAX_SESSIONS:
        oldest_key = min(_SESSIONS, key=lambda k: float(_SESSIONS[k].get("_created_monotonic", 0.0)))
        _SESSIONS.pop(oldest_key, None)


class CreateSessionRequest(BaseModel):
    profile: str = "eddy"
    agent_session_id: str
    subject_type: str = "global"
    subject_id: int | None = None
    channel: str | None = None
    ingest_path: str | None = None
    scoped_token: str | None = None
    provider: str = "local"
    context: dict = Field(default_factory=dict)


class CreateSessionResponse(BaseModel):
    agent_session_id: str
    channel: str | None
    provider: str
    actions_enabled: bool


class RunTurnRequest(BaseModel):
    prompt: str
    context: str | None = None


@router.post("/sessions", response_model=CreateSessionResponse)
async def create_session(req: CreateSessionRequest) -> CreateSessionResponse:
    settings = get_settings()
    _evict_expired_sessions()
    payload = req.model_dump()
    payload["_created_monotonic"] = time.monotonic()
    _SESSIONS[req.agent_session_id] = payload
    return CreateSessionResponse(
        agent_session_id=req.agent_session_id,
        channel=req.channel,
        provider=req.provider,
        # Reflects the gate: tools only fire when local actions are enabled.
        actions_enabled=settings.eddy_agent_local_actions_enabled,
    )


@router.delete("/sessions/{session_id}")
async def close_session(session_id: str) -> dict:
    _SESSIONS.pop(session_id, None)
    return {"closed": True, "session_id": session_id}


@router.post("/sessions/{session_id}/turn")
async def run_turn(session_id: str, body: RunTurnRequest) -> dict:
    settings = get_settings()
    _evict_expired_sessions()

    # Gate closed → inert stub (unchanged Phase-0 behavior; no tools fire).
    if not settings.eddy_agent_local_actions_enabled:
        return {"accepted": True, "session_id": session_id, "stub": True, "reason": "actions_disabled"}

    session = _SESSIONS.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="unknown agent session")

    scoped_token = session.get("scoped_token")
    if not scoped_token:
        raise HTTPException(status_code=422, detail="session has no scoped token; cannot draft proposals")

    async with httpx.AsyncClient() as client:
        dispatcher = make_laravel_dispatcher(
            base_url=settings.agency_api_base_url,
            scoped_token=scoped_token,
            client=client,
            subject={"subject_type": session.get("subject_type"), "subject_id": session.get("subject_id")},
        )
        loop = LocalAgentLoop(
            proxy_base_url=settings.eddy_agent_local_base_url,
            model=settings.eddy_agent_local_model,
            client=client,
            dispatcher=dispatcher,
            max_turns=min(settings.eddy_agent_max_turns, 8),
        )
        result = await loop.run(body.prompt, body.context)

    return {"session_id": session_id, "stub": False, **result.as_dict()}


@router.post("/sessions/{session_id}/approve")
async def approve(session_id: str, body: dict) -> dict:
    # Eddy never self-approves — approval is a human act through the Laravel ops ledger.
    return {"ok": True, "session_id": session_id, "note": "approval is human-only via the ops ledger"}
