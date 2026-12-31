# Zephyrus Staff Handbook & Capability Reference

**Scope:** Staff-facing desktop and wall-display web application (`origin/main` baseline `ec235cd6` — Phase 2 redesign complete).  
**Out of Scope:** Native mobile staff apps (**Hummingbird**, separate repository), patient-facing application (**Nightingale**, separate identity realm), developer galleries (`/design/*`), and mobile-web layouts (desktop and wall displays only).  
**Companion Plan & Devlog:** `docs/plans/staff-handbook-plan-2026-12-30.md` · [DEVLOG-staff-handbook-2026-12-30.md](../../devlog/DEVLOG-staff-handbook-2026-12-30.md)

---

## Start Here

- **[Staff Capability Reference](./capability-reference.md)** — Complete code-traced inventory of every staff capability, route, controller, page file, required permission, data origin, feature flag, Eddy 2.0 draft action catalog, and clinical/operational method citation.

## Role Handbooks

Staff role handbooks are written in plain language for day-to-day hospital teams (technical routes, role codes, capability identifiers, and feature-flag names live in the [Staff Capability Reference](./capability-reference.md)). Phase 2 redesign is complete at `ec235cd6`; every staff page on `main` is final. Where a feature is disabled by default (such as Home Hospital, Patient Messages, Virtual Rounds, Arena, Care Pathways, or Eddy) or mobile-only (EVS), the handbook states that plainly.

| Role Handbook | Who Uses It | Current Walkthrough Coverage |
|---|---|---|
| [Charge Nurse](./roles/charge-nurse.md) | Charge nurses, bedside nurses, hospitalists, intensivists, case managers, and discharge coordinators | All enabled staff pages documented (disabled-by-default & mobile-only pages clearly labeled) |
| [Bed Manager](./roles/bed-manager.md) | Bed managers, house supervisors, capacity leads, and operations leaders | All enabled staff pages documented (disabled-by-default pages clearly labeled) |
| [Perioperative Manager](./roles/perioperative-manager.md) | Perioperative managers and operating room nurses | All enabled staff pages documented (simulation timing & disabled-by-default pages clearly labeled) |
| [Emergency Lead](./roles/emergency-lead.md) | Emergency department charge nurses, triage nurses, and emergency physicians | All enabled staff pages documented (disabled-by-default pages clearly labeled) |
| [Transport and Staffing Coordinator](./roles/transport-and-staffing.md) | Transport dispatchers, transfer center coordinators, transport leads, and staffing office coordinators | All enabled staff pages documented (disabled-by-default pages clearly labeled) |
| [Ancillary Leads](./roles/ancillary-leads.md) | Radiology, laboratory, blood bank, pharmacy, and process improvement leads (plus mobile-only EVS reference) | All enabled staff pages documented (EVS mobile-only & disabled-by-default pages clearly labeled) |
| [Executive](./roles/executive.md) | Hospital executives and read-only operational observers | All enabled staff pages documented (disabled-by-default pages clearly labeled) |
| [Administrator](./roles/administrator.md) | System, identity, privilege, facility, policy, AI, audit, integration, data, and care-pathway administrators | All enabled staff pages documented (Hospital Branding, Governance, Integrations & disabled-by-default pages clearly labeled) |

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

## Domain Coverage Summary

All Phase 2 screens are merged on `main` (`ec235cd6`). Walkthrough coverage by domain:

| # | Domain | Capability Reference Section | Walkthrough Coverage |
|---:|---|---|---|
| 1 | **Cockpit** | [§1 Cockpit & Shell](./capability-reference.md#1-cockpit-and-shared-shell) | All enabled pages documented (Sign-in/Account, Cockpit, Executive Brief, Decision Queue, Error Pages); Eddy dock off unless turned on |
| 2 | **Capacity** (RTDC, Flow 4D, Virtual Rounds) | [§2 Capacity](./capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds) | All enabled pages documented (Bed Placement, Unit/Service/Global Huddles, Bed Tracking, Flow 4D, Ancillary Services, Discharge Priorities, Forecasts & Study trends); Virtual Rounds off unless turned on |
| 3 | **Perioperative** | [§3 Perioperative](./capability-reference.md#3-perioperative) | All enabled pages documented (Room Status & Case Management labelled time-of-day simulation with cancelled cases excluded, Block Schedule, Utilization Forecast, Demand Analysis, OR Resource Planning & all 5 surgical Study analytics) |
| 4 | **Emergency** | [§4 Emergency](./capability-reference.md#4-emergency) | All enabled pages documented (Triage, Treatment, Resource Management, Flow 4D, Arrival/Acuity/Resource Predictions & ED Study analytics; durations in hours & minutes) |
| 5 | **Transport and Staffing** | [§5 Transport and Staffing](./capability-reference.md#5-transport-and-staffing) | All enabled pages documented (Transport worklists/Dispatch, Resources, Transfers, Transport Analytics, Staffing Office & Staffing Alignment Wizard) |
| 6 | **Ancillary** (Radiology, Lab, Pharmacy, EVS) | [§6 Ancillary](./capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs) | All enabled pages documented (Radiology, Lab, Blood Bank, Pharmacy boards, Modality Utilization & all 4 Study TAT/IR pages); EVS is mobile-only (Hummingbird) |
| 7 | **Home and Patient Messages** | [§7 Home and Patient Messages](./capability-reference.md#7-home-and-patient-messages) | Off unless your hospital has turned it on (5 Home Hospital pages + Patient Message Inbox) |
| 8 | **Analysis and Improvement** (Analytics, Arena, PDSA, Care Pathways) | [§8 Analysis and Improvement](./capability-reference.md#8-analysis-and-improvement) | All enabled pages documented (Operations Intelligence hub & sections, Bottlenecks, Process Analysis, Root Cause, Active Cycles, Opportunities, Library, PDSA Cycles); Arena & Care Pathways off unless turned on |
| 9 | **Administration** (Admin & Integrations) | [§9 Administration](./capability-reference.md#9-administration-and-integrations) | All enabled pages documented (Overview, User Management, Roles & Capabilities, Auth Providers, User Audit, Access Reviews, System Health, Cockpit Thresholds, AI Providers, Enterprise Setup, Hospital Branding, Data Protection & Integrations) |
