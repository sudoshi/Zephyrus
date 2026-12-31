# Zephyrus Staff Handbook & Capability Reference

**Scope:** Staff-facing desktop and wall-display web application (`origin/main` baseline `24cbde7e`).  
**Out of Scope:** Native mobile staff apps (**Hummingbird**, separate repository), patient-facing application (**Nightingale**, separate identity realm), developer galleries (`/design/*`), and mobile-web layouts (desktop and wall displays only).  
**Companion Plan & Devlog:** `docs/plans/staff-handbook-plan-2026-12-30.md` · [DEVLOG-staff-handbook-2026-12-30.md](../../devlog/DEVLOG-staff-handbook-2026-12-30.md)

---

## Start Here

- **[Staff Capability Reference](./capability-reference.md)** — Complete code-traced inventory of every staff capability, route, controller, page file, required permission, data origin, feature flag, Eddy 2.0 draft action catalog, and clinical/operational method citation.

## Role Handbooks

Staff role handbooks are written in plain language for day-to-day hospital teams (technical routes, role codes, capability identifiers, and feature-flag names live in the [Staff Capability Reference](./capability-reference.md)). Step-by-step screen walkthroughs and screenshots are held until each domain's Phase 2 screens merge.

| Role Handbook | Who Uses It | Current Status |
|---|---|---|
| [Charge Nurse](./roles/charge-nurse.md) | Charge nurses, bedside nurses, hospitalists, intensivists, case managers, and discharge coordinators | Cockpit, Decision Queue, Capacity, Transport & Staffing, and Ancillary walkthroughs ready (merged #141, #143, #150, #154); remaining screens pending redesign |
| [Bed Manager](./roles/bed-manager.md) | Bed managers, house supervisors, capacity leads, and operations leaders | Cockpit, Decision Queue, Capacity, Perioperative, Emergency & Transport/Staffing walkthroughs ready (merged #141, #143, #145/#151/#155, #147, #150); remaining screens pending redesign |
| [Perioperative Manager](./roles/perioperative-manager.md) | Perioperative managers and operating room nurses | Cockpit, Decision Queue, Capacity huddles, Perioperative (including Forecast), Transport/Staffing & Blood Bank/Lab walkthroughs ready (merged #141, #143, #145/#149/#151/#155, #150, #154); remaining screens pending redesign |
| [Emergency Lead](./roles/emergency-lead.md) | Emergency department charge nurses, triage nurses, and emergency physicians | Cockpit, Decision Queue, Capacity, Emergency, Transport & Ancillary walkthroughs ready (merged #141, #143, #147, #150, #154); remaining screens pending redesign |
| [Transport and Staffing Coordinator](./roles/transport-and-staffing.md) | Transport dispatchers, transfer center coordinators, transport leads, and staffing office coordinators | Cockpit, Decision Queue, Global Huddle & Transport / Staffing Office walkthroughs ready (merged #141, #143, #150); remaining screens pending redesign |
| [Ancillary Leads](./roles/ancillary-leads.md) | Radiology, laboratory, blood bank, pharmacy, and process improvement leads (plus mobile-only EVS reference) | Cockpit, Decision Queue, Capacity & Ancillary (Radiology, Laboratory, Blood Bank, Pharmacy) walkthroughs ready (merged #141, #143, #154); remaining screens pending redesign |
| [Executive](./roles/executive.md) | Hospital executives and read-only operational observers | Cockpit, Decision Queue & Staffing Office walkthroughs ready (merged #141, #150; themed charts #153); remaining screens pending redesign |
| [Administrator](./roles/administrator.md) | System, identity, privilege, facility, policy, AI, audit, integration, data, and care-pathway administrators | Hospital Branding (#140), Cockpit & Decision Queue (#141), User Management role assignment / Administrator scope (#144), and Error Pages (#152) documented; remaining screens pending redesign |

---

## Data Origin & Status Legend

Every entry in the Capability Reference and Role Handbooks uses the following honest provenance labels (per `PRODUCT.md` and `AGENTS.md` — no fabricated freshness or silent mock data):

| Label | Meaning |
|---|---|
| **`recorded`** | Backed by live queries against PostgreSQL (`prod.*`, `ops.*`, `eddy.*`, `arena.*`, `care_pathways.*`, `home.*`). *Note: In the rolling Summit Regional rehearsal environment (`DEMO_MODE=true`), the database itself contains synthetic hospital data — never real patient records.* |
| **`recorded` (demo fallback)** | Live database query when records exist; falls back to disclosed synthetic/demo fields (`simulatedFields` + `SimulatedFieldsNote` or `provenance: 'demo'`) only when `DEMO_MODE=true` or historical depth is incomplete. |
| **`simulated`** | Driven by fixture adapters, deterministic simulated clocks, static configured capacity constants, or optional synthetic planning models (disclosed explicitly per screen). |
| **`planned`** | Approved or stubbed capability not yet live in serving code (e.g., Phase 2 Hospital Co-Branding, inactive DRG pathway clinical serving, deferred Process Analysis measure tabs). |
| **`disabled by default`** | Fail-closed behind a feature flag that defaults to `false` (hidden from navigation and returns HTTP 404 when off). |
| **`unverified`** | Traced statically in code, not yet walked interactively on merged Phase 2 screens. |

---

## Phase 2 Domain Rollout Order

Detailed screen walkthroughs and screenshots are added domain by domain strictly in this order after each domain's Phase 2 Aetheris UI merges and stabilizes:

| # | Domain | Capability Reference Section | Handbook Screen Walkthrough Status |
|---:|---|---|---|
| 1 | **Cockpit** | [§1 Cockpit & Shell](./capability-reference.md#1-cockpit-and-shared-shell) | Merged (#141, #152): Cockpit ("Needs action now", "Waiting for a decision", wall display), Decision Queue & Error Pages documented; Executive Brief & Eddy dock `screens pending redesign` (screenshots held until remaining domains merge) |
| 2 | **Capacity** (RTDC, Flow 4D, Virtual Rounds) | [§2 Capacity](./capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds) | Merged (#143): Bed Placement, Unit/Service/Global Huddles & Discharge Priorities documented; remaining Capacity screens `screens pending redesign` (screenshots held) |
| 3 | **Perioperative** | [§3 Perioperative](./capability-reference.md#3-perioperative) | Merged (#145, #149, #151, #155): Room Status, Case Management (cancelled cases excluded; labelled time-of-day simulation), Block Schedule & OR Utilization Forecast (95% Prediction Range) documented; remaining forecasts & analytics `screens pending redesign` (screenshots held) |
| 4 | **Emergency** | [§4 Emergency](./capability-reference.md#4-emergency) | Merged (#147): ED Triage ("Waiting") & ED Treatment ("Needs action") documented; remaining Emergency screens `screens pending redesign` (screenshots held) |
| 5 | **Transport and Staffing** | [§5 Transport and Staffing](./capability-reference.md#5-transport-and-staffing) | Merged (#150): Transport worklists/Dispatch (next step first, "Stop or escalate" disclosure), Resources, Transfers & Staffing Office documented; Transport Analytics & Staffing Alignment `screens pending redesign` (screenshots held) |
| 6 | **Ancillary** (Radiology, Lab, Pharmacy, EVS) | [§6 Ancillary](./capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs) | Merged (#154): Blood Bank Readiness ("Needs action" grouping) plus Radiology, Laboratory & Pharmacy operational boards (hours/minutes durations & plain-word filter labels like `STAT`, `ED`, `OR gate`) documented; Modality Utilization & Study TAT pages `screens pending redesign` (screenshots held) |
| 7 | **Home and Patient Messages** | [§7 Home and Patient Messages](./capability-reference.md#7-home-and-patient-messages) | `screens pending redesign` |
| 8 | **Analysis and Improvement** (Analytics, Arena, PDSA, Care Pathways) | [§8 Analysis and Improvement](./capability-reference.md#8-analysis-and-improvement) | `screens pending redesign` |
| 9 | **Administration** (Admin & Integrations) | [§9 Administration](./capability-reference.md#9-administration-and-integrations) | Merged (#140 Hospital Branding, #144 User Management role assignment & widened Administrator scope) documented; remaining Admin screens `screens pending redesign` (screenshots held) |
