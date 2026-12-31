<div align="center">

<img src="zephyrus.png" alt="Zephyrus" width="112" />

# Zephyrus

### The Hospital Operations Command Center

**Rigorous. Composed. Defensible.**

A single, real-time operations cockpit that unifies the Emergency Department, Real-Time Demand & Capacity, Perioperative services, Ancillary Radiology & Laboratory flow, 4D Hospital Navigation, and Object-Centric Process Intelligence into one instrument — built to be *trusted at a glance* during a surge and *defended line-by-line* in a Monday executive review.

[![CI/CD](https://github.com/sudoshi/Zephyrus/actions/workflows/main.yml/badge.svg)](https://github.com/sudoshi/Zephyrus/actions/workflows/main.yml)
[![Stack](https://img.shields.io/badge/Laravel_11_%C2%B7_React_18_%C2%B7_Inertia_2_%C2%B7_Reverb-2563EB)](#architecture)
[![HMI](https://img.shields.io/badge/ISA--101_HMI-WCAG_2.2_AA-2DD4BF)](#design-system)
[![AI](https://img.shields.io/badge/Eddy_2.0_%C2%B7_Arena_OCEL_2.0-C9A227)](#the-intelligence-layer)
[![License](https://img.shields.io/badge/License-MIT-0F172A.svg)](#license)

[**Live Demo (zephyrus.acumenus.net)**](https://zephyrus.acumenus.net) · [**Product Brief**](PRODUCT.md) · [**Design System**](DESIGN.md) · [**Interactive Showcase**](website/index.html)

</div>

---

![Zephyrus Hospital Operations Command Center](docs/screenshots/01-cockpit.png)

> **The Operations Cockpit** — An ISA-101 high-performance situational-awareness bridge. Cool slate is the resting baseline; saturated status color is an *earned* exception signal; status is always encoded by **shape + color + label**, never color alone.

---

## What Zephyrus Is

Zephyrus is a **product-register command center** for hospital operations — designed for a mixed clinical and executive audience switched by role rather than fragmented across separate products:

- **House-wide operations leaders** — nursing supervisors, bed managers, and command-center staff balancing demand, capacity, boarding, and transport across the entire hospital.
- **Frontline unit staff** — charge nurses, ED clinicians, and ancillary leads working a live department mid-shift, glancing rather than studying.
- **Executives & administrators** — CMO / COO / CNO reviewing throughput, prime-time OR utilization, staffing variance, and quality outcomes with denominators that survive scrutiny.

Every screen follows one deterministic hierarchy — the **Altitude** model — surfaced directly in the top navigation as **Cockpit → Workspaces → Study**: *glance → drill-in-place → live workspace → retrospective study*.

---

## What's New in Zephyrus 2.0 (December 2026)

Zephyrus 2.0 collapsed six parallel overview dashboards and eight navigation silos into one instrument — and recent releases expand the bridge across every operational layer:

- **Role-Aware Persona Glass & NeumorUI Command Center**: Role-scoped workspaces with Liquid Glass & NeumorUI command controls, recorded-only figure integrity (zero fabricated zeros), and graceful drill-in-place redirects from legacy URLs.
- **Eddy 2.0 Co-Pilot (Phases 0–4)**: Upgraded approval-gated operations agent with read-only default posture, dry-run/rollback contracts, Action Inbox, and Executive Operations Briefs backed by local **MedGemma / qwen3** via LiteLLM.
- **Unified 4D Hospital Movement Tracing & 3D Hospital Explorer**: Interactive WebGL (`three.js`) floor-by-floor, department, and furnished-patient-room explorer integrating live patient census, transfers, operational replay, and cleanly separated simulated journeys.
- **Arena — Object-Centric Process Intelligence (OCEL 2.0)**: 93 seeded hospital reference models across 8 operational domains mined via **OCPM / pm4py**, linking bottleneck causality directly into PDSA improvement cycles and Eddy proposals.
- **250 Verified DRG Care Pathways (`v43.1`)**: Expanded terminology-verified inpatient care pathway catalog bridged directly into Flow 4D milestones.
- **Ancillary Radiology & Laboratory Flow Boards**: Modality-level CT/MRI/IR/US scanner state and aging boards alongside specimen collection-to-result clocks, hemolysis/rejection pre-analytic quality, and discharge/OR-blocking gates.
- **Hummingbird & Nightingale Native Companions**: Dedicated Kotlin-Multiplatform mobile companions extracted with verified BFF API compatibility contracts.

---

## Visual Tour

| House Capacity & 24-Unit Acuity Grid | Patient Flow 4D Navigator (3D Hospital WebGL) |
|---|---|
| ![House Capacity & Unit Grid](docs/screenshots/00-command-overview.webp) | ![Patient Flow 4D Navigator](docs/screenshots/03-patient-flow.png) |
| Surge level, net bed position, ED boarding, source-trust badges, and acuity-adjusted occupancy across every inpatient unit. | Multi-floor 3D hospital replay (`three.js`) tracing patient movement, unit occupancy delays, transport trails, and duration-risk barriers. |

| Arena — Hospital OCEL 2.0 Model Landscape | Eddy 2.0 — Governed Agent Inbox |
|---|---|
| ![Arena OCEL 2.0](docs/screenshots/02-arena.png) | ![Eddy Agent Inbox](docs/screenshots/08-agent-inbox.png) |
| 93 bounded hospital process models rendered as interactive React Flow maps with object collision analysis and conformance tracking. | Read-only governed agent roster (*Capacity Commander*, *Data Quality Agent*, *Executive Briefing Agent*) feeding an approval-gated human action queue. |

| RTDC Bed Tracking & Pending Flow | Perioperative — OR Utilization & Opportunity |
|---|---|
| ![RTDC Bed Tracking](docs/screenshots/04-bed-tracking.png) | ![OR Utilization](docs/screenshots/14-or-utilization.png) |
| 544 staffed beds, real-time pending admissions/discharges/transfers, 4-hour net bed position, and unit-level tight/open telemetry. | Prime-time utilization, turnover breakdowns, first-case on-time starts, efficiency ratio (`83.2%`), and quantified monthly case opportunity. |

| Ancillary — Radiology Imaging Flow Board | Ancillary — Laboratory Specimen Flow Board |
|---|---|
| ![Radiology Flow Board](docs/screenshots/15-radiology-flow.png) | ![Laboratory Flow Board](docs/screenshots/16-laboratory-flow.png) |
| Live scanner state (`CT`, `MRI`, `IR`, `NM`, `US`), modality aging heatmaps, discharge-blocking exams, and barrier Pareto analysis. | Collection-to-receive & receive-to-result operational clocks, STAT compliance, pre-analytic hemolysis/rejection quality, and critical callback gates. |

| Executive Operations Brief | Operations Intelligence & Bottleneck Causality |
|---|---|
| ![Executive Operations Brief](docs/screenshots/07-executive-brief.png) | ![Operations Intelligence](docs/screenshots/10-process-intel.png) |
| Automated root-cause synthesis, governed mitigation plan, and measured impact composed by the Executive Briefing Agent. | Process variants, placement cycle intervals, causal cascade footprints, and PDSA action queues grounded in canonical event logs. |

| Workforce Staffing Office | Administration & Append-Only Audit Ledger |
|---|---|
| ![Staffing Office](docs/screenshots/11-staffing.png) | ![Administration & Audit Ledger](docs/screenshots/09-admin.png) |
| Live coverage posture across 4,517 active staff (`3,528.5 FTE`), skill-mix breakdowns, credential alerts, and float/agency mitigation. | Managed user onboarding, cockpit threshold governance, integration control plane, and an append-only accountability ledger with actor, event, outcome, and IP. |

> All screens render **synthetic demo data** (*Summit Regional Medical Center*, a fictional 500-bed Level I Trauma academic medical center). No real patient information is shown.

---

## Core Operational Workflows

- **Emergency Department (ED)**: Live census, door-to-provider, LWBS, admitted boarding, EMS inbound, and a live **NEDOCS** crowding index computed directly from `prod.*` fact tables.
- **Real-Time Demand & Capacity (RTDC)**: Event-sourced bed tracking, bed placement, **Patient Flow 4D** WebGL hospital replay, and global / service-line / unit **huddles**.
- **Perioperative**: Block utilization, prime-time utilization, room-running, turnover analysis, case scheduling, and PACU holds — with denominators reconciled across the entire application.
- **Ancillary Flow (Radiology & Laboratory)**: Scanner uptime, modality aging, discharge-blocking diagnostics, specimen turnaround clocks, and critical callback safety loops.
- **Process Improvement & Care Pathways**: PDSA cycles, root-cause analysis, opportunity library, **250 DRG Care Pathways**, and OCEL 2.0 process mining.
- **Staffing · Transport · Integrations**: Shift-fulfillment workforce telemetry, EMS/internal transport SLA dispatch, and an operational connector & feed-trust control plane.

---

## The Intelligence Layer

### Eddy 2.0 — Governed Operations Co-Pilot
Eddy is an **approval-gated** operations copilot. Every state-changing recommendation routes through a human approval queue; agents default to read-only and declare role, scope, PHI policy, dry-run, rollback, and audit metadata. Cockpit warning/critical tiles feed directly into the **Action Inbox** and **Executive Brief**, closing the loop from *glance → alert → proposed action → human approval*. Local LLM routing (**MedGemma / qwen3** via LiteLLM) keeps hospital copilot reasoning sovereign and cloud-independent.

### Arena — Object-Centric Process Intelligence
Arena projects hospital operations into an **OCEL 2.0** (Object-Centric Event Log) and mines multi-object interactions (Encounter × Admit Decision × Placement Request × Bed Stay × Unit) with a Python **OCPM / pm4py** sidecar — exposing why boarding happens before teams redesign workflows.

### Hummingbird & Nightingale — Native Mobile Companions
Extracted native Kotlin-Multiplatform mobile companions backed by Zephyrus's mobile BFF, bringing live cockpit telemetry, patient flow alerts, and Eddy approvals to operations leaders on the floor.

---

## Architecture

**Thin Laravel backend, React front-of-house over Inertia.js 2.** Controllers render pages via `Inertia::render()`; versioned JSON APIs under `/api/` power live AJAX surfaces and the mobile BFF.

| Layer | Technology |
|---|---|
| **Backend** | Laravel 11 · PHP 8.2+ · Sanctum · Spatie Permission · `firebase/php-jwt` (OIDC) |
| **Frontend** | React 18 · TypeScript · Inertia.js 2 · Vite 6 · TailwindCSS 3 · HeroUI · NeumorUI |
| **Realtime** | Laravel Reverb (WebSockets) + Laravel Echo |
| **Visualization** | Nivo · Recharts · Chart.js · React Flow · `three.js` (Patient Flow 4D / 3D Hospital) |
| **Database** | PostgreSQL multi-schema `raw → stg → prod → star` (+ `fhir`); app reads `prod` |
| **Process Mining** | Python + `pm4py` sidecar (Arena), OCEL 2.0 projection |
| **AI Co-Pilot** | Local **MedGemma / qwen3** via LiteLLM proxy (Eddy 2.0 + Arena copilots) |
| **Mobile** | Kotlin Multiplatform (**Hummingbird** & **Nightingale**), mobile BFF |

---

## Design System — "The Operations Bridge"

Enforced automatically by `scripts/check-ui-canon.sh` and design hooks (see [DESIGN.md](DESIGN.md) & [CLAUDE.md](CLAUDE.md)):

- **Two-System Rule**: Cool blue/slate `healthcare-*` tokens (`#0F172A`, `#1E293B`, `#2563EB`) govern all operational surfaces; Acumenus heritage **crimson `#9B1B30` + gold `#C9A227`** appear strictly in brand moments and `:focus-visible` rings.
- **Earned Urgency**: Status color is rationed across four signals (`#2DD4BF` teal, `#E5A84B` amber, `#E85A6B` coral, `#60A5FA` info-blue). Coral-red is reserved for real breaches — zero alarm-fatigue dashboards.
- **Never Color Alone**: Every status encodes **shape + color + label** for **WCAG 2.2 AA** legibility across both dark-default and light themes, paired with **Figtree** and `tabular-nums`.

---

## Authentication & Security

- **Managed Onboarding**: Registration collects name, email, and phone; the backend generates a temporary password delivered via Resend and enforces `must_change_password` via a non-dismissable first-login modal.
- **Authentik OIDC SSO** (`firebase/php-jwt`) + **Spatie RBAC** + **Sanctum** API authentication.
- **Append-Only Accountability Ledger** (`/admin`): Records actor, event, outcome, and source IP across authentication, page access, and state mutations.

See [AUTHENTICATION.md](AUTHENTICATION.md) for the protected auth contract.

---

## Getting Started

**Prerequisites:** PHP 8.2+, Composer, Node.js + npm, PostgreSQL 16/17.

```bash
git clone https://github.com/sudoshi/Zephyrus.git
cd Zephyrus

composer install
npm install
cp .env.example .env
php artisan key:generate

# Provision multi-schema warehouse + Summit Regional synthetic hospital
php artisan migrate
php artisan zephyrus:demo-seed

# Launch local dev servers (Laravel :8001 + Vite HMR :5176)
./start-dev.sh
```

### Build, Test & Lint

```bash
npm run build                 # Production frontend build
php artisan test              # PHP feature & unit tests
npm run test                  # Vitest frontend suite
npm run test:e2e              # Playwright E2E suite
./vendor/bin/pint             # PHP code style
npx tsc --noEmit              # Strict TypeScript check
```

See [Testing and Release Evidence](docs/guides/TESTING-AND-RELEASE-EVIDENCE.md) for concurrent lane proofs and hashed release-evidence workflows.

---

## Deployment

Production is **manual-only** (`https://zephyrus.acumenus.net` behind Apache + `php8.5-fpm` + systemd Reverb). GitHub Actions runs CI only.

```bash
./deploy.sh --check      # Read-only local/GitHub/SSH/production preflight
./deploy.sh              # Sync CI-green main, build, deploy, and verify
./deploy.sh --migrate --path database/migrations/YYYY_MM_DD_HHMMSS_example.php
```

See [docs/operations/DEPLOYMENT_CHECKLIST.md](docs/operations/DEPLOYMENT_CHECKLIST.md) and [docs/operations/DEVELOPMENT-AND-PRODUCTION-RELEASE-RUNBOOK.md](docs/operations/DEVELOPMENT-AND-PRODUCTION-RELEASE-RUNBOOK.md).

---

## Interactive Mini-Website

Zephyrus ships with a standalone Scroll Experience showcase site in [`website/`](website/index.html) featuring ISA-101 bridge parallax, an interactive **Altitude Switcher (`Cockpit → Workspaces → Study`)**, a pinned 6-screen operational walkthrough, and the **Eddy 2.0 + Arena OCEL 2.0 + 4D Hospital** horizontal cinema track. Preview locally:

```bash
python3 -m http.server 8097 --directory website
# Open http://localhost:8097
```

---

## Project Status & Documentation Map

Zephyrus 2.0 (P0–P7) is **shipped and deployed to production** with live cockpit, Persona Glass / NeumorUI, Eddy 2.0, Unified 4D/3D Hospital Explorer, Ancillary Flow Boards, and Arena OCEL 2.0 enabled. Wall-display hardening (P8) and native iOS validation remain in active beta — see the full stakeholder register at [docs/product/beta-known-limitations.md](docs/product/beta-known-limitations.md).

| Doc | What It Covers |
|---|---|
| [PRODUCT.md](PRODUCT.md) | Strategic product context, audience, personality, design principles |
| [DESIGN.md](DESIGN.md) | The visual system — "The Operations Bridge" |
| [AGENTS.md](AGENTS.md) | Engineering, build, and deployment conventions |
| [AUTHENTICATION.md](AUTHENTICATION.md) | Auth flow & protected contract |
| [docs/README.md](docs/README.md) | Index of the complete `docs/` tree |
| [docs/product/ZEPHYRUS-2.0-PLAN.md](docs/product/ZEPHYRUS-2.0-PLAN.md) | Zephyrus 2.0 evolution master plan |
| [docs/product/ZEPHYRUS-2.0-PART-X.md](docs/product/ZEPHYRUS-2.0-PART-X.md) | Arena — object-centric process intelligence |
| [docs/plans/EDDY-AI-AGENT-PLAN.md](docs/plans/EDDY-AI-AGENT-PLAN.md) | Eddy 2.0 agent architecture & governance |
| [docs/operations/DEPLOYMENT_CHECKLIST.md](docs/operations/DEPLOYMENT_CHECKLIST.md) | Production release runbook |

---

## License

MIT © Acumenus Data Sciences / Wellstack.ai
