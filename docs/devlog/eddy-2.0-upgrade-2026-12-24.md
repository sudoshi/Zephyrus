# Execution Log — Eddy 2.0 Upgrade

24 December 2026 · [Implementation Plan](../plans/eddy-2.0-upgrade-2026-12-24.md)

## Baseline (Pre-Phase 0)

- **Python (`eddy/tests/`):** 36 passed, 1 skipped (`uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`)
- **PHP (`tests/Feature/Eddy`, `tests/Unit/Eddy`):** 53 passed (293 assertions)
- **Frontend (`tests/js/eddy/`):** 21 passed (5 test files)

## Phase 0 — Safety, Parity & Foundation Fixes

### Completed Changes
- **Streaming safety, fallback & usage parity:**
  - `eddy/app/routers/eddy.py` & `eddy/app/routing/chat_adapters.py`: added pre-first-token cloud→local fallback on `/eddy/chat/stream`, captured Ollama `prompt_eval_count`/`eval_count` on stream completion, and emitted full telemetry (`tokens_in`, `tokens_out`, `cost_usd`, `latency_ms`, `request_hash`, `transport`, `route_reason`, `fallback_reason`, `sanitizer_redaction_count`) on the terminal `complete` SSE event.
  - `app/Services/Eddy/EddyChatService.php`: `persistStreamResult()` now records real streamed token counts, cost, transport, route/fallback reasons, and redaction counts in `eddy_messages.metadata` and `eddy_cloud_usage`.
- **Bounded, sanitized `page_data` wiring:**
  - `eddy/app/routing/router.py`: `build_system_prompt()` formats `page_data` via `_format_page_data()` (PHI-sanitized, capped at 1,500 chars, wrapped in `<untrusted_page_data>`) on both `/eddy/chat` and `/eddy/chat/stream`.
  - `resources/js/features/eddy/hooks.ts` & `resources/js/Components/Eddy/EddySlideOver.tsx`: `useEddyContext()` extracts strictly PHI-free route/scope/data-source provenance (`dataSource`, `source`, `observedAt`, `generatedAt`, `demoMode`, `simulatedFields`) and forwards `page_data` + `page_component` on chat streams; `stream.ts` & `eddyStore.ts` preserve `routeReason` and `fallbackReason`.
- **Action catalog & local agent model lockstep:**
  - `eddy/app/agent/tools.py`: expanded `ANTHROPIC_TOOLS` from 6 to all 15 `EddyActionService::CATALOG` actions.
  - `eddy/app/config.py`: aligned `eddy_agent_local_model` default to `qwen3:8b` (matching `config/eddy.php`).
- **Dismissal preference learning:**
  - `routes/api.php` & `app/Http/Controllers/Api/Eddy/EddyActionController.php`: added `POST /api/eddy/actions/dismiss` validating catalog membership and recording `rejected` in `EddyLearningService`.
  - `resources/js/features/eddy/api.ts` & `resources/js/Components/Eddy/EddyApprovalCard.tsx`: wired Dismiss button to call `dismissEddyAction()` (best-effort, never mutating domain state).
- **Status & BAA PHI posture endpoint:**
  - `config/eddy.php`, `app/Services/Eddy/EddyChatService.php`, `app/Http/Controllers/Api/Eddy/EddyChatController.php`, `routes/api.php`: added explicit `baa.anthropic_signed`/`baa.gemini_signed` config flags and `GET /api/eddy/status` (with typed Zod schema + client helper in `resources/js/features/eddy/{schemas,api}.ts`).

### Verification (2026-12-24)
- **Python (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`):** `42 passed, 1 skipped` in 0.39s.
- **PHP (`php artisan test tests/Feature/Eddy tests/Unit/Eddy tests/Feature/Mobile/Eddy`):** `62 passed (339 assertions)` in 9.39s.
- **Frontend (`npx vitest run tests/js/eddy/`):** `21 passed (5 test files)` in 1.41s.
- **PHP Pint (`./vendor/bin/pint --test` on all modified PHP files):** passed.

## Phase 1 — Eddy 2.0 Co-Pilot Shell, Surface Hydration & Deterministic Offline Ops Core

### Completed Changes
- **Surface-specific live context & source-provenance badges:**
  - `app/Services/Eddy/EddyContextService.php`: added bounded `surface_detail` domain aggregates (`rtdc`, `ed`, `transport`, `improvement`, `command_center`, `admin`) and `sources` badges (`live`, `stale`, `simulated`, `unavailable`) surfaced directly on assistant replies.
- **Deterministic Offline Ops Core:**
  - `app/Services/Eddy/EddyOfflineFallbackService.php`: live-telemetry fallback responder supporting `/brief`, `/freshness`, `/barriers`, and copyable `/draft` cards (`shift_handoff`, `huddle_brief`, `escalation_memo`, `pdsa_charter`, `ops_status_report`) when the Python/Ollama/cloud model is unavailable.
  - `app/Http/Concerns/ProxiesEddyChatStream.php` & `app/Services/Eddy/EddyChatService.php`: wired pre-token upstream stream failure fallback to `offlineFallbackForStream()`, persisted `drafts`, `follow_ups`, and `sources` in `eddy_messages.metadata`, accepted `standing_rules` in `EddyChatRequest`, and returned rich message metadata on `GET /api/eddy/conversations/{uuid}`.
- **Structured tags & flicker-free streaming holdback:**
  - `eddy/app/routing/router.py` & `eddy/app/routers/eddy.py`: added `extract_structured_blocks()` for `<propose_action>`, `<draft_card>`, and `<followups>`, `safe_stream_prefix_end()` holdback so partial XML never flashes during streaming, and sanitized `standing_rules` prompt injection.
- **Eddy 2.0 4-tab Co-Pilot UI:**
  - `resources/js/Components/Eddy/EddyMarkdown.tsx`: XSS-safe zero-dependency Markdown renderer (tables, headings, blockquotes, lists, code blocks with Copy, safe `https?://` links only).
  - `resources/js/Components/Eddy/EddyDraftCard.tsx`: copyable structured draft card component.
  - `resources/js/Components/Eddy/EddyMessageList.tsx`: renders `EddyMarkdown`, `SourcePill` badges, `EddyDraftCard`, `EddyApprovalCard`, dynamic follow-up chips, surface-aware starter prompts, and per-message Copy.
  - `resources/js/Components/Eddy/EddyThreadsTab.tsx`, `EddyOpsToolsTab.tsx`, `EddyMemoryTab.tsx`, `EddySlideOver.tsx`, and `resources/js/stores/eddyStore.ts`: full 4-tab shell (`Chat | Threads | Ops | Memory`), live Laravel conversation switcher/archive/Markdown export, compact/wide toggle, Stop Streaming (`AbortController`), non-PHI Shift Tasks & Waiting-On dependencies, Standing Operational Rules, and live BAA/PHI posture strip.

### Verification (2026-12-24)
- **Python (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`):** `45 passed, 1 skipped` in 0.47s.
- **PHP (`php artisan test tests/Feature/Eddy tests/Unit/Eddy tests/Feature/Mobile/Eddy`):** `64 passed (355 assertions)` in 11.36s.
- **Frontend (`npx vitest run tests/js/eddy/`):** `23 passed (6 test files)` in 2.08s.
- **PHP Pint (`./vendor/bin/pint --test` on all modified/new PHP files):** passed.

## Phase 2 — Local Ops Brain, 3-Tier Action Policy, Editable Versioned Proposals & Read-Only Tools

### Completed Changes
- **3-tier action policy & client-side PHI guard (`resources/js/features/eddy/eddyActionPolicy.ts`):**
  - Implemented `classifyEddyAction()` (`forbidden | confirm | auto`, fail-closed on unknown actions) and `containsPotentialPhi()` guarding local scratchpad/memory commands against SSN, MRN, DOB, phone, email, and encounter references.
- **Client-side Local Ops Brain & Slash Command Autocomplete (`resources/js/features/eddy/eddyLocalBrain.ts`, `EddySlideOver.tsx`, `EddyMessageList.tsx`, `EddyOpsToolsTab.tsx`, `eddyStore.ts`):**
  - Added 16 slash commands with live composer autocomplete popover (`/`).
  - Zero-LLM local execution for `/go` (resolved strictly against server-authorized `flattenNavigation(navigationAccess(page.props))` from `navigationConfig.ts`), `/task`, `/wait`, `/timer` (live countdowns in Ops Tools tab), `/remember`, `/dark`, `/light`, `/new`, `/export`, and `/help` — with 1-click Undo pills (`EddyUndoEntry`) for reversible UI actions.
- **Editable, versioned approval lifecycle with optimistic concurrency & atomic claim:**
  - `app/Exceptions/EddyProposalConflictException.php`, `app/Services/Eddy/EddyActionService.php`, `app/Http/Controllers/Api/Eddy/EddyActionController.php`, `routes/api.php`: added `PATCH /api/eddy/actions/{approvalUuid}` and `POST /api/eddy/actions/{approvalUuid}/approve` (human web-session only) using `DB::transaction` + `lockForUpdate()` row locks, `Recommendation.evidence.revision` optimistic version checks (`409 VERSION_MISMATCH`), and double-approval prevention (`409 ALREADY_DECIDED`).
  - `resources/js/Components/Eddy/EddyApprovalCard.tsx`, `resources/js/features/eddy/{api,schemas}.ts`: added inline **Edit** / **Save revision** (`v{revision}` badge) before approval and atomic versioned approval with conflict error surfacing.
- **Read-only operational query tools:**
  - `app/Http/Controllers/Api/Eddy/EddyToolController.php` & `routes/api.php`: added `POST /api/eddy/tools/query` (web auth) and `POST /api/eddy/agent/tools/query` (Sanctum `ops:read`), strictly dispatching through `AgentToolRegistry` with PHI redaction.
  - `eddy/app/agent/tools.py` & `eddy/app/agent/local_loop.py`: added `query_capacity_snapshot`, `query_data_quality`, and `query_executive_brief` to `ALL_ANTHROPIC_TOOLS` and routed them in `make_laravel_dispatcher()` to `/api/eddy/agent/tools/query` without creating spurious proposals.

### Verification (2026-12-24)
- **Python (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`):** `46 passed, 1 skipped` in 0.36s.
- **PHP (`php artisan test tests/Feature/Eddy tests/Unit/Eddy tests/Feature/Mobile/Eddy`):** `68 passed (381 assertions)` in 10.48s.
- **Frontend (`npx vitest run tests/js/eddy/`):** `29 passed (7 test files)` in 1.99s.
- **TypeScript (`tsc --noEmit` on Eddy paths):** 0 errors.
- **PHP Pint (`./vendor/bin/pint --test` on all modified/new PHP files):** passed.

## Phase 3 — Expanded Command Mode, Live Context Rail, Huddle Prep Dossier & Shift Playbooks

### Completed Changes
- **Live Operational Rail & Bounded Huddle Prep Dossier backend:**
  - `app/Services/Eddy/EddyRailService.php`, `app/Http/Controllers/Api/Eddy/EddyChatController.php`, `routes/api.php`: added `GET /api/eddy/rail` (live capacity pulse, honest source provenance badges, findings, user-scoped pending Eddy approvals with `version`) and `GET /api/eddy/huddle-prep` (bounded 15-minute Huddle Prep Dossier with copyable `huddle_brief` draft card and follow-up suggestions).
- **Transparent Preference-Learning Inspection & Reset:**
  - `app/Services/Eddy/EddyLearningService.php`, `app/Http/Controllers/Api/Eddy/EddyChatController.php`, `routes/api.php`: added `GET /api/eddy/learning` and `POST /api/eddy/learning/reset`, surfaced in `EddyMemoryTab.tsx`.
- **Expanded Command Mode & Right Live Context Rail:**
  - `resources/js/Components/Eddy/EddyLiveRail.tsx` & `EddySlideOver.tsx`: expanding the panel (`wide` mode, `max-w-4xl`) now splits desktop view into Main Co-Pilot + Right Live Context Rail with live capacity pulse tiles, source provenance badges, inline atomic **Approve** for pending Eddy drafts, live shift tasks / Waiting-On items, active countdown timers, and 1-click triggers (`Shift Brief`, `Huddle Prep`, `Barrier Sweep`, `Handoff Wrap`).
  - Wired `/huddle` slash command directly to the bounded Huddle Prep Dossier endpoint.
- **Confirmation-Gated Shift Playbooks:**
  - `resources/js/features/eddy/eddyPlaybooks.ts` & `EddyOpsToolsTab.tsx`: added three non-PHI hospital operations playbooks (`Morning Bed Huddle Prep`, `Red-Stretch Readiness Sweep`, `Shift-Change Handoff Wrap`) requiring explicit operator step preview + confirmation (`Confirm & Run`) before execution.

### Verification (2026-12-24)
- **Python (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`):** `46 passed, 1 skipped` in 0.38s.
- **PHP (`php artisan test tests/Feature/Eddy tests/Unit/Eddy tests/Feature/Mobile/Eddy`):** `71 passed (407 assertions)` in 11.86s.
- **Frontend (`npx vitest run tests/js/eddy/`):** `31 passed (9 test files)` in 2.82s.
- **TypeScript (`tsc --noEmit` on Eddy paths):** 0 errors.
- **PHP Pint (`./vendor/bin/pint --test` on all modified/new PHP files):** passed.

## Phase 4 — Gemini Fast/Deep Adapter, Calm Neural Voice, Dictation & Proactive Launcher

### Completed Changes
- **Gemini Fast/Deep cloud adapter & fallback (`eddy/app/`):**
  - `eddy/app/config.py` & `eddy/app/routing/profiles.py`: added Gemini configuration (`gemini_api_key`, `gemini_base_url`, `eddy_gemini_fast_model=gemini-3.5-flash-lite`, `eddy_gemini_deep_model=gemini-3-flash-preview`, `eddy_gemini_tts_model=gemini-3.1-flash-tts-preview`, `eddy_tts_voice=Charon`, `eddy_piper_tts_url`) and Gemini token pricing (live-verified against Google's Gemini API).
  - `eddy/app/routing/chat_adapters.py`, `eddy/app/routing/router.py`, `eddy/app/routers/eddy.py`: added `GeminiGenerateContentAdapter` (`.chat()` + `.stream()`), `mode: "fast" | "deep"` model resolution (`resolve_cloud_model()`), and pre-first-token Gemini→local Ollama fallback on both chat and stream endpoints.
- **Calm neural voice (TTS/STT) with demo-friendly configurable BAA gating:**
  - `eddy/app/routers/voice.py` & `eddy/app/main.py`: added `POST /eddy/tts` (local Piper/Kokoro HTTP voice server first when `EDDY_PIPER_TTS_URL` is set, falling back to Gemini HD TTS with `pcm16_to_wav()` WAV conversion and calm default voice `Charon`) and `POST /eddy/transcribe` (Gemini multimodal STT).
  - `config/eddy.php`, `app/Services/Eddy/EddyProviderPolicyService.php`, `app/Http/Requests/Eddy/EddyChatRequest.php`, `app/Services/Eddy/EddyChatService.php`, `app/Http/Controllers/Api/Eddy/EddyVoiceController.php`, `routes/api.php`: added `gemini_generate_content` transport, `mode` validation/forwarding, `config('eddy.baa.enforce')` (`EDDY_ENFORCE_BAA`, default `false` for demo, toggleable to `true` for strict HIPAA BAA enforcement returning `412 BAA_REQUIRED`), `POST /api/eddy/tts`, `POST /api/eddy/transcribe`, and voice capability reporting on `GET /api/eddy/status`.
- **Frontend Fast/Deep toggle, calm voice controls, dictation & proactive launcher:**
  - `resources/js/features/eddy/eddyVoice.ts`, `schemas.ts`, `api.ts`, `resources/js/stores/eddyStore.ts`: added `EDDY_CALM_VOICES` (`Charon`, `Orus`, `Kore`, `Aoede`), `markdownToSpoken()`, `speakEddyText()` (server `/api/eddy/tts` → calm browser Web Speech fallback), `stopEddySpeech()`, `createBrowserDictation()`, and persisted voice/model preferences (`modelMode`, `autoSpeak`, `voiceId`, `volume`).
  - `resources/js/Components/Eddy/EddySlideOver.tsx`, `EddyMessageList.tsx`, `EddyMemoryTab.tsx`: wired Fast/Deep composer toggle, Auto-Speak header toggle, Mic Dictation button (`Alt+E`), per-message **Read** audio playback, and **Voice & Audio Cadence** settings (voice selector, volume slider, auto-speak, Preview).
  - `resources/js/Components/Eddy/EddyLauncher.tsx`: added proactive shift countdown timer pill and open shift-item count badge while preserving Zephyrus design tokens.

### Verification (2026-12-24)
- **Python (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`):** `50 passed, 1 skipped` in 0.49s.
- **PHP (`php artisan test tests/Feature/Eddy tests/Unit/Eddy tests/Feature/Mobile/Eddy`):** `74 passed (416 assertions)` in 12.31s.
- **Frontend (`npx vitest run tests/js/eddy/`):** `33 passed (10 test files)` in 2.70s.
- **TypeScript (`tsc --noEmit` on Eddy paths):** 0 errors.
- **PHP Pint (`./vendor/bin/pint --test` on all modified/new PHP files):** passed.
