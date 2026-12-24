"""Subsystem A — Eddy chat (provider-neutral). Phase 1: real routing.

Routes a turn to the local MedGemma (default) or the frontier Claude per the
provider_policy Laravel sends, enforces the PHI gate, and returns the reply with
usage + route metadata. Eddy stays stateless — Laravel persists messages and
writes the cloud-usage ledger from this response.
"""

from __future__ import annotations

import json

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.config import get_settings
from app.routing.chat_adapters import (
    AnthropicMessagesAdapter,
    ChatAdapterError,
    ChatAdapterRequest,
    GeminiGenerateContentAdapter,
    OllamaChatAdapter,
)
from app.routing.profiles import ProviderProfile
from app.routing.router import (
    ChatRouter,
    _normalize_history,
    build_system_prompt,
    extract_structured_blocks,
    safe_stream_prefix_end,
)
import httpx

router = APIRouter(prefix="/eddy", tags=["eddy-chat"])


class ChatRequest(BaseModel):
    message: str
    surface: str = "chat"
    page_context: str | None = None
    page_component: str | None = None
    page_data: dict = Field(default_factory=dict)
    history: list[dict] = Field(default_factory=list)
    user_profile: dict = Field(default_factory=dict)
    user_id: int | None = None
    conversation_id: str | None = None
    provider_policy: dict | None = None
    live_context: dict = Field(default_factory=dict)
    knowledge: list[dict] = Field(default_factory=list)
    allowed_actions: list[str] = Field(default_factory=list)
    mode: str = "fast"


@router.post("/chat")
async def chat(req: ChatRequest) -> dict:
    result = await ChatRouter(get_settings()).run(
        message=req.message,
        surface=req.surface,
        page_context=req.page_context or req.page_component,
        page_data=req.page_data,
        history=req.history,
        user_profile=req.user_profile,
        provider_policy=req.provider_policy,
        live_context=req.live_context or None,
        knowledge=req.knowledge or None,
        allowed_actions=req.allowed_actions or None,
        reasoning_mode=req.mode if req.mode in {"fast", "deep"} else "fast",
    )
    return result.to_dict()


@router.post("/chat/stream")
async def chat_stream(req: ChatRequest) -> StreamingResponse:
    """SSE token stream. Uses the exact same ChatRouter.resolve_route() PHI gate,
    cloud allow-listing, and complexity routing as /eddy/chat so PHI can never
    egress to a frontier cloud provider over streaming."""
    settings = get_settings()
    policy = req.provider_policy or {}
    chat_router = ChatRouter(settings)
    reasoning_mode = req.mode if req.mode in {"fast", "deep"} else "fast"
    decision = chat_router.resolve_route(
        message=req.message,
        page_context=req.page_context or req.page_component,
        page_data=req.page_data,
        history=req.history,
        user_profile=req.user_profile,
        provider_policy=policy,
        live_context=req.live_context or None,
        knowledge=req.knowledge or None,
    )
    wants_cloud = decision.wants_cloud

    system_prompt = build_system_prompt(
        req.surface,
        req.page_context or req.page_component,
        req.user_profile,
        req.live_context or None,
        req.knowledge or None,
        req.allowed_actions or None,
        page_data=req.page_data or None,
    )
    adapter_req = ChatAdapterRequest(
        system_prompt=system_prompt,
        message=req.message,
        history=_normalize_history(req.history),
        max_output_tokens=2400 if reasoning_mode == "deep" else None,
    )

    def _complete_frame(
        *,
        full_text: str,
        ev_payload: dict,
        profile: ProviderProfile,
        fallback_reason: str | None,
    ) -> str:
        clean, proposed, drafts, follow_ups = extract_structured_blocks(full_text or ev_payload.get("full_content", ""))
        return f"data: {json.dumps({'complete': True, 'clean_reply': clean, 'proposed_action': proposed, 'drafts': drafts, 'follow_ups': follow_ups, 'model': ev_payload.get('model') or profile.model, 'provider': profile.provider, 'transport': profile.transport, 'tokens_in': int(ev_payload.get('tokens_in') or 0), 'tokens_out': int(ev_payload.get('tokens_out') or 0), 'cost_usd': float(ev_payload.get('cost_usd') or 0.0), 'latency_ms': ev_payload.get('latency_ms'), 'request_hash': ev_payload.get('request_hash') or '', 'route_reason': decision.route_reason, 'fallback_reason': fallback_reason, 'sanitizer_redaction_count': decision.sanitizer_redaction_count})}\n\n"

    async def event_stream():
        fallback_reason = decision.fallback_reason
        cloud_failed_before_tokens = False

        if wants_cloud:
            is_gemini = decision.cloud_provider == "gemini"
            cloud_profile = ProviderProfile(
                provider="gemini" if is_gemini else "anthropic",
                transport="gemini_generate_content" if is_gemini else "anthropic_messages",
                model=chat_router.resolve_cloud_model(
                    "gemini" if is_gemini else "anthropic",
                    policy,
                    reasoning_mode,
                ),
                base_url=settings.gemini_base_url if is_gemini else None,
                entitlement=policy.get("entitlement", "org_api_key"),
            )
            full = ""
            emitted_len = 0
            emitted_any = False
            cloud_client: httpx.AsyncClient | None = httpx.AsyncClient() if is_gemini else None
            try:
                if is_gemini and cloud_client is not None:
                    agen = GeminiGenerateContentAdapter(
                        profile=cloud_profile,
                        api_key=settings.gemini_api_key,
                        client=cloud_client,
                        base_url=settings.gemini_base_url,
                    ).stream(adapter_req)
                else:
                    agen = AnthropicMessagesAdapter(
                        profile=cloud_profile,
                        api_key=settings.anthropic_api_key,
                    ).stream(adapter_req)

                async for ev in agen:
                    if ev.kind == "token":
                        full += ev.token
                        safe_end = safe_stream_prefix_end(full)
                        if safe_end > emitted_len:
                            emitted_any = True
                            yield f"data: {json.dumps({'token': full[emitted_len:safe_end]})}\n\n"
                            emitted_len = safe_end
                    elif ev.kind == "error":
                        if not emitted_any:
                            fallback_reason = str(ev.payload.get("error_class") or "provider_error")
                            cloud_failed_before_tokens = True
                            break
                        yield _sse(ev)
                    elif ev.kind == "complete":
                        yield _complete_frame(
                            full_text=full,
                            ev_payload=ev.payload,
                            profile=cloud_profile,
                            fallback_reason=fallback_reason,
                        )
            except ChatAdapterError as exc:
                if not emitted_any:
                    fallback_reason = exc.error_class
                    cloud_failed_before_tokens = True
                else:
                    yield f"data: {json.dumps({'error': str(exc), 'error_class': exc.error_class})}\n\n"
            finally:
                if cloud_client is not None:
                    await cloud_client.aclose()

            if not cloud_failed_before_tokens:
                yield "data: [DONE]\n\n"
                return

        local_profile = ProviderProfile(
            provider="ollama",
            transport="ollama_chat",
            model=settings.eddy_ollama_model,
            base_url=settings.ollama_base_url,
            entitlement="local",
        )
        full = ""
        emitted_len = 0
        async with httpx.AsyncClient() as client:
            try:
                agen = OllamaChatAdapter(
                    profile=local_profile,
                    client=client,
                    default_num_predict=settings.eddy_ollama_num_predict,
                    keep_alive_seconds=settings.eddy_ollama_keep_alive,
                    timeout_seconds=180,
                ).stream(adapter_req)
                async for ev in agen:
                    if ev.kind == "token":
                        full += ev.token
                        safe_end = safe_stream_prefix_end(full)
                        if safe_end > emitted_len:
                            yield f"data: {json.dumps({'token': full[emitted_len:safe_end]})}\n\n"
                            emitted_len = safe_end
                    elif ev.kind == "error":
                        yield _sse(ev)
                    elif ev.kind == "complete":
                        yield _complete_frame(
                            full_text=full,
                            ev_payload=ev.payload,
                            profile=local_profile,
                            fallback_reason=fallback_reason,
                        )
            except ChatAdapterError as exc:
                yield f"data: {json.dumps({'error': str(exc), 'error_class': exc.error_class})}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


def _sse(ev) -> str:
    if ev.kind == "token":
        return f"data: {json.dumps({'token': ev.token})}\n\n"
    if ev.kind == "error":
        return f"data: {json.dumps({'error': ev.payload.get('message'), 'error_class': ev.payload.get('error_class')})}\n\n"
    return f"data: {json.dumps({'complete': True, 'model': ev.payload.get('model')})}\n\n"
