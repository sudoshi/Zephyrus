"""Zephyrus Patient-Flow Arena — OCPM sidecar FastAPI entrypoint (Part X, X1).

Mounts /health, /ocel/summary, /discover. Stateless and read-only over a
de-identified OCEL 2.0 export; the Laravel orchestrator caches results and the
React Study UI renders them. Ships disabled with the rest of the Arena
(`ARENA_ENABLED`); this service simply refuses no requests — the flag gates the
Laravel routes that call it.
"""

from __future__ import annotations

import hmac

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.config import get_settings
from app.routers import capacity, conformance, copilot, discover, health, performance

settings = get_settings()

app = FastAPI(title="Zephyrus Patient-Flow Arena (OCPM sidecar)", version=__version__)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Internal-Service-Token", "X-Request-Id"],
)


@app.middleware("http")
async def enforce_internal_service_token(request: Request, call_next):
    expected = get_settings().arena_internal_service_token.strip()
    if expected and request.url.path not in {"/", "/health"} and request.method != "OPTIONS":
        provided = request.headers.get("X-Internal-Service-Token", "")
        if not hmac.compare_digest(provided, expected):
            return JSONResponse(status_code=401, content={"detail": "unauthorized internal service call"})
    return await call_next(request)

app.include_router(health.router)
app.include_router(discover.router)
app.include_router(conformance.router)
app.include_router(performance.router)
app.include_router(copilot.router)
app.include_router(capacity.router)


@app.get("/")
async def root() -> dict:
    return {"service": "zephyrus-arena", "version": __version__, "docs": "/docs"}
