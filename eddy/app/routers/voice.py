"""Eddy Voice endpoints — calm, clear, professional neural TTS & STT.

TTS priority:
  1. Local neural TTS (`EDDY_PIPER_TTS_URL`, e.g. Piper or Kokoro HTTP server) — zero cloud egress.
  2. Gemini Native HD TTS (`gemini-2.5-flash-preview-tts` with calm clinical voices: Charon, Orus, Kore, Aoede).

STT:
  - Gemini multimodal audio transcription for hands-busy command center dictation.
"""

from __future__ import annotations

import base64
import re
import struct

import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.config import get_settings

router = APIRouter(prefix="/eddy", tags=["eddy-voice"])

CALM_VOICES: tuple[dict[str, str], ...] = (
    {"id": "Charon", "label": "Charon · Calm & authoritative (Command Center)"},
    {"id": "Orus", "label": "Orus · Confident & executive"},
    {"id": "Kore", "label": "Kore · Crisp & clear"},
    {"id": "Aoede", "label": "Aoede · Warm & steady"},
)
CALM_VOICE_IDS: frozenset[str] = frozenset(v["id"] for v in CALM_VOICES)


class TtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1200)
    voice: str | None = None


class TranscribeRequest(BaseModel):
    audio_base64: str = Field(min_length=16, max_length=6_500_000)
    mime_type: str = Field(default="audio/webm", max_length=64)


def pcm16_to_wav(pcm: bytes, sample_rate: int = 24000, num_channels: int = 1) -> bytes:
    """Wrap raw 16-bit mono PCM returned by Gemini Native TTS in a 44-byte RIFF WAV header."""
    bits_per_sample = 16
    byte_rate = sample_rate * num_channels * bits_per_sample // 8
    block_align = num_channels * bits_per_sample // 8
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        36 + len(pcm),
        b"WAVE",
        b"fmt ",
        16,
        1,
        num_channels,
        sample_rate,
        byte_rate,
        block_align,
        bits_per_sample,
        b"data",
        len(pcm),
    )
    return header + pcm


@router.post("/tts")
async def synthesize_speech(req: TtsRequest) -> Response:
    settings = get_settings()
    voice_name = req.voice if req.voice in CALM_VOICE_IDS else (settings.eddy_tts_voice if settings.eddy_tts_voice in CALM_VOICE_IDS else "Charon")

    # 1. Local neural TTS (Piper / Kokoro HTTP server) if configured
    if settings.eddy_piper_tts_url:
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    settings.eddy_piper_tts_url,
                    json={"text": req.text, "voice": voice_name},
                )
                resp.raise_for_status()
                return Response(
                    content=resp.content,
                    media_type=resp.headers.get("content-type", "audio/wav"),
                    headers={"Cache-Control": "no-store", "X-Eddy-Voice-Provider": "piper"},
                )
        except Exception as exc:
            if not settings.gemini_api_key:
                raise HTTPException(status_code=502, detail=f"Local neural TTS failed: {type(exc).__name__}") from exc

    # 2. Gemini Native HD TTS (calm, clear, professional command-center cadence)
    if not settings.gemini_api_key:
        raise HTTPException(status_code=503, detail="Neural TTS is not configured (set EDDY_PIPER_TTS_URL or GEMINI_API_KEY).")

    style_cue = "Read aloud in a calm, clear, measured, professional hospital operations voice: "
    url = f"{settings.gemini_base_url.rstrip('/')}/v1beta/models/{settings.eddy_gemini_tts_model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": f"{style_cue}{req.text}"}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {"voiceName": voice_name},
                },
            },
        },
    }

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                url,
                json=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": settings.gemini_api_key},
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini HD TTS failed: {type(exc).__name__}") from exc

    inline = None
    for cand in data.get("candidates") or []:
        for part in ((cand or {}).get("content") or {}).get("parts") or []:
            if isinstance(part, dict) and isinstance(part.get("inlineData"), dict) and part["inlineData"].get("data"):
                inline = part["inlineData"]
                break
        if inline:
            break

    if not inline:
        raise HTTPException(status_code=502, detail="Gemini TTS returned no audio data.")

    raw_audio = base64.b64decode(inline["data"])
    mime = str(inline.get("mimeType") or "audio/L16;codec=pcm;rate=24000").lower()
    if "l16" in mime or "pcm" in mime:
        m = re.search(r"rate=(\d+)", mime)
        rate = int(m.group(1)) if m else 24000
        audio = pcm16_to_wav(raw_audio, sample_rate=rate, num_channels=1)
        return Response(content=audio, media_type="audio/wav", headers={"Cache-Control": "no-store", "X-Eddy-Voice-Provider": "gemini"})

    return Response(content=raw_audio, media_type=mime, headers={"Cache-Control": "no-store", "X-Eddy-Voice-Provider": "gemini"})


@router.post("/transcribe")
async def transcribe_audio(req: TranscribeRequest) -> dict:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise HTTPException(status_code=503, detail="Audio transcription requires GEMINI_API_KEY.")

    clean_mime = req.mime_type.split(";")[0].strip().lower()
    if not re.match(r"^audio/(webm|ogg|mp4|mpeg|wav|x-m4a)$", clean_mime):
        raise HTTPException(status_code=400, detail="Unsupported audio MIME type.")

    url = f"{settings.gemini_base_url.rstrip('/')}/v1beta/models/{settings.eddy_gemini_fast_model}:generateContent"
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"inlineData": {"mimeType": clean_mime, "data": req.audio_base64}},
                    {
                        "text": (
                            "Transcribe this spoken hospital operations message accurately with proper healthcare "
                            "operations terminology (ED, RTDC, NEDOCS, EVS, OR, PDSA, unit names) and punctuation. "
                            "Return ONLY the verbatim transcript text."
                        )
                    },
                ],
            }
        ],
        "generationConfig": {"maxOutputTokens": 400, "temperature": 0},
    }

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                url,
                json=payload,
                headers={"Content-Type": "application/json", "x-goog-api-key": settings.gemini_api_key},
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Audio transcription failed: {type(exc).__name__}") from exc

    parts = []
    for cand in data.get("candidates") or []:
        for part in ((cand or {}).get("content") or {}).get("parts") or []:
            if isinstance(part, dict) and isinstance(part.get("text"), str):
                parts.append(part["text"])

    return {"text": "".join(parts).strip()}
