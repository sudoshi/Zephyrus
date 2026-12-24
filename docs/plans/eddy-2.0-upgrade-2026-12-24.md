# Eddy 2.0 — Hospital Operations Co-Pilot Upgrade Plan

24 December 2026 · [Execution and verification](../devlog/eddy-2.0-upgrade-2026-12-24.md)

## Decision and Scope

Upgrade Zephyrus's **Eddy** AI operations assistant from its Phase 1–6 Parthenon-derived foundation (`Eddy 1.0`) to **Eddy 2.0**, synthesizing the strongest verified patterns from our two sibling assistants:
- **Glance (DayFlow):** instant client-side local brain + slash commands, 3-tier action security policy (`forbidden | confirm | auto`), versioned editable atomic proposals, bounded parallel context hydration with explicit source-health badges, expandable Chief-of-Staff Live Context Rail, inspectable non-PHI memory & shift playbooks, 1-click undo pills, and proactive presence.
- **Abby 2.0 (Medgnosis):** HIPAA / FDA §3060 BAA-aware dual-context PHI gate (`full | deidentified`), RBAC-scoped operational + admin hydration checked pre-stream, deterministic offline fallback core, XSS-safe Markdown renderer (`AbbyMarkdown`), structured copyable draft cards, multi-thread management, and Fast/Deep + Gemini native function calling.

### Confirmed Product Decisions
- **First release wave:** Execute **Phase 0 → Phase 1 → Phase 2** sequentially, desktop-first alongside the `persona-glass` Liquid Glass desktop rollout.
- **Providers:** Support **Ollama/MedGemma** (local default), **Anthropic/Claude**, AND a **Gemini adapter** (Fast/Deep + native function calling), all governed by `EddyProviderPolicyService` and explicit `*_BAA_SIGNED` flags.
- **Voice (Phase 4):** Target a **clear, calm, professional neural voice** (e.g., local neural TTS such as Piper/Kokoro for zero-PHI-egress default, with optional BAA-gated Gemini HD `Charon`/`Orus` voices) rather than robotic browser speech synthesis.
- **Mobile compatibility:** Desktop-first delivery. Preserve the byte-compatible Hummingbird mobile SSE contract (`ProxiesEddyChatStream`) and defer Web↔Mobile cross-device Ops Memory sync to Phase 3.

## Non-Negotiable Architecture & Safety Invariants

1. **Advice, Not Autopilot:** Eddy never mutates domain tables directly. Every operational action flows through `EddyActionService` → `OperationalActionLifecycleService` (`ops.recommendations → ops.actions → ops.approvals`). `ops:approve` is strictly human-only; scoped agent tokens carry `ops:draft` only.
2. **Stateless Python Service / Stateful Laravel:** Laravel owns database persistence, authentication, RBAC, audit logging, and live context hydration. The Python FastAPI `eddy/` service remains stateless and exclusively holds cloud provider API keys.
3. **Truthful Source Provenance:** Aligned with [persona-glass-2026-12-23.md](./persona-glass-2026-12-23.md), every live context slice distinguishes `operational` vs `simulated` vs `stale` vs `unavailable`, and surfaces that status honestly to both the model and the operator.
4. **Single Navigation Source:** Any safe UI `navigate` action or `/go` slash command resolves strictly through `resources/js/config/navigationConfig.ts` filtered by server-computed capabilities and feature flags.
5. **Zero PHI in Memory, Telemetry, or Unsigned Cloud Egress:** Non-PHI Ops Memory, Standing Rules, Waiting-On items (unit/room/dept scope only — never patient names or MRNs), and audit records contain zero PHI. Any cloud provider without a signed BAA receives de-identified aggregates only and blocks attachments/cloud audio.

---

## Phased Delivery Program

### Phase 0 — Safety, Parity & Foundation Fixes *(Current Active Phase)*
Fixes five concrete gaps uncovered in the Eddy 1.0 audit before layering new UI or providers:

1. **Streaming Path Safety & Accounting Parity (`eddy/app/routers/eddy.py`, `eddy/app/routing/router.py`, `app/Services/Eddy/EddyChatService.php`):**
   - Extract shared route-decision logic (`ChatRouter.decide_route()`) so `/eddy/chat/stream` enforces the exact same `RuleRouter`, `scan()` PHI gate (`eddy_phi_detection_enabled` + `eddy_phi_block_on_detection`), BAA check, and automatic cloud→local fallback before tokens flush.
   - Forward `tokens_in`, `tokens_out`, `cost_usd`, `route_reason`, `fallback_reason`, `sanitizer_redaction_count`, and `request_hash` in the terminal `complete` SSE event and persist real usage in `EddyChatService::persistStreamResult()`.
2. **Wire `page_data` End-to-End (`eddy/app/routing/router.py`, `resources/js/features/eddy/hooks.ts`, `EddySlideOver.tsx`):**
   - Inject sanitized, bounded `page_data` (active route, scope, source mode `operational | simulated`, observed timestamp, key screen counters) into `build_system_prompt()` wrapped in an untrusted-data boundary.
   - Pass structured, PHI-free `page_data` from `useEddyContext()` on Inertia pages into `streamEddyChat()`.
3. **Action Catalog & Model Config Lockstep (`eddy/app/agent/tools.py`, `eddy/app/config.py`, `config/eddy.php`):**
   - Bring `eddy/app/agent/tools.py` into 15/15 lockstep with `EddyActionService::CATALOG` (adding `propose_pdsa_cycle`, `propose_pathway_correction`, `propose_escalation_response`, `propose_hah_enrollment`, `propose_stepdown_cohort`, `propose_visit_reschedule`, `flag_rpm_gap`, `propose_home_discharge`, and `flag_transition_barrier`).
   - Align `eddy_agent_local_model` default (`qwen3:8b`) across `config/eddy.php` and `eddy/app/config.py`.
4. **Record Proposal Dismissals in Preference Learning (`EddyActionController.php`, `routes/api.php`, `EddyApprovalCard.tsx`, `resources/js/features/eddy/api.ts`):**
   - Add `POST /api/eddy/actions/dismiss` (authenticated human web session) recording `EddyLearningService::recordDecision($user, $actionType, 'rejected')` so dismissed dock proposals actually train operator action ordering.
5. **Eddy Status & Capabilities Endpoint (`GET /api/eddy/status`):**
   - Expose active surface policy summary, provider/model, `phi_mode` (`full | deidentified`), BAA posture flags (`anthropic_baa_signed`, `gemini_baa_signed`), and feature capabilities (`streaming`, `deep_mode`, `local_agent`, `voice`, `vision`) to drive honest UI badges and banners.

### Phase 1 — Eddy 2.0 Co-Pilot Shell, Dual-Context PHI Gate & Surface Hydration
- **XSS-Safe Markdown (`EddyMarkdown.tsx`):** Zero-dependency renderer supporting tables, headings, fenced code blocks with Copy, blockquotes, lists, and safe links.
- **4-Tab Co-Pilot Panel (`Chat | Threads | Ops Tools | Memory`):**
  - Wire **Threads** to existing Laravel `/api/eddy/conversations` endpoints (search, new, switch, archive, Markdown export).
  - Add **Stop Streaming** (`AbortController`), **Copy** reply, role+surface **Starter Prompts**, dynamic **`<followups>` chips**, and **Copyable Draft Cards** (`shift_handoff`, `huddle_brief`, `escalation_memo`, `pdsa_charter`, `ops_status_report`).
  - Apply Liquid Glass floating chrome + opaque high-contrast data cards aligned with `DESIGN.md` and `persona-glass-2026-12-23.md`.
- **Surface-Specific Context Hydrator + BAA-Aware Dual Context:**
  - Extend `EddyContextService` with bounded domain hydrators (`ed`, `rtdc`, `periop`, `transport`, `evs`, `staffing`, `improvement`, `admin`) using per-source timeouts and a UTF-8 byte budget.
  - Build explicit `full` vs `deidentified` context envelopes; emit **Source Status Pills** (`live`, `stale`, `simulated`, `unavailable`) per reply.
- **Deterministic Offline Ops Core:** Guaranteed responder for `/brief`, `/freshness`, `/barriers`, and navigation when Ollama/cloud is unavailable.

### Phase 2 — Local Ops Brain, 3-Tier Action Policy, Editable Versioned Proposals & Read Tools
- **Client-Side `eddyLocalBrain.ts` + Slash Command Autocomplete:** Instant zero-LLM execution for `/brief`, `/huddle`, `/barriers`, `/approvals`, `/freshness`, `/go`, `/wait`, `/timer`, `/draft`, `/remember`, `/new`, `/export`, `/help`.
- **3-Tier Action Policy (`forbidden | confirm | auto`):**
  - `auto` UI actions (`navigate` strictly validated against `navigationConfig.ts`, `switch_scope`, `set_theme`, `open_command_palette`, `set_timer`, `add_shift_note`) with **1-Click Undo Pills**.
  - `confirm` actions: all 15 `EddyActionService::CATALOG` operational proposals + standing rules + playbooks.
  - `forbidden`: `ops:approve`, `toggle_wall_mode`, `bypass_phi_gate`, `modify_provider_policy`, `switch_user_role`.
- **Editable, Versioned Approval Cards:** Inline edit (`title`, `scope_key`, `params`, `rationale`) incrementing `version` with `409 VERSION_MISMATCH` protection, atomic claim (`pending → executing`), and explicit `unknown` timeout state.
- **Read-Only Operational Query Tools:** Expose `AgentToolRegistry` read tools to Eddy's chat/agent loop so Eddy can inspect unit capacity, open barriers, and pathway conformance mid-turn.

### Phase 3 — Expanded Command Mode, Live Context Rail, Ops Memory & Hummingbird Sync
- Toggleable **Compact Slide-Over ↔ Expanded Chief-of-Staff Modal** with a **Right Live Context Rail** (scope/freshness, pending approvals, shift tasks, Waiting-On operational dependencies, countdown timers, 1-click Shift Brief / Huddle Prep / Handoff Wrap).
- **Huddle Prep Dossier (`/huddle`)** combining capacity pressure, top barriers, pending approvals, stale feeds, and Waiting-On blockers.
- **Inspectable Non-PHI Ops Memory & Shift Playbooks** with optional Web↔Hummingbird LWW + tombstone sync.

### Phase 4 — Gemini Adapter, Calm Neural Voice & Proactive Presence
- **Gemini Chat Adapter (`gemini_generate_content`)** in `eddy/app/routing/chat_adapters.py` + `EddyProviderPolicyService` supporting Fast/Deep modes and native function calling, gated on `GEMINI_BAA_SIGNED` and surface policies.
- **Calm, Clear Professional Voice:** Self-hosted local neural TTS (Piper/Kokoro) as zero-PHI-egress default + optional BAA-gated Gemini HD TTS (`Charon` calm clinical / `Orus` executive), Push-to-Talk (`Alt+E`) dictation, and `markdownToSpoken()`.
- **Proactive `EddyLauncher` Presence:** Pending approvals badge, countdown timer pill, earned-urgency shift nudges (strictly suppressed in wall mode and reduced motion).

---

## Verification Gates

Each phase requires passing:
1. Python FastAPI tests (`cd eddy && uv run --with-requirements requirements.txt --with pytest --with respx pytest -q`)
2. Laravel Feature & Unit tests (`php artisan test tests/Feature/Eddy tests/Unit/Eddy`)
3. Frontend Vitest suite (`npx vitest run tests/js/eddy/`)
4. PHP Pint formatting check on modified PHP files (`./vendor/bin/pint --test`)
