# Zephyrus Staff Handbook & Capability Reference

**Scope:** Staff-facing desktop and wall-display web application (`origin/main` baseline `460351c4`).  
**Out of Scope:** Native mobile staff apps (**Hummingbird**, separate repository), patient-facing application (**Nightingale**, separate identity realm), developer galleries (`/design/*`), and mobile-web layouts (desktop and wall displays only).  
**Companion Plan & Devlog:** `docs/plans/staff-handbook-plan-2026-12-30.md` · [DEVLOG-staff-handbook-2026-12-30.md](../../devlog/DEVLOG-staff-handbook-2026-12-30.md)

---

## Start Here

- **[Staff Capability Reference](./capability-reference.md)** — Complete code-traced inventory of every staff capability, route, controller, page file, required permission, data origin, feature flag, Eddy 2.0 draft action catalog, and clinical/operational method citation.

## Role Handbooks

All 31 canonical account roles in `config/authorization.php` (plus `super_user -> superuser` and `navigationConfig.ts` workforce role codes) map to one primary handbook below. Step-by-step screen instructions and screenshots are held until each domain's Phase 2 Aetheris screens merge.

| Role Handbook | Primary Audience & Covered Role Codes | Current Status |
|---|---|---|
| [Charge Nurse](./roles/charge-nurse.md) | `charge_nurse`, `bedside_nurse`, `hospitalist`, `intensivist`, `case_manager`, `discharge_coordinator` | Skeleton ready (`screens pending redesign`) |
| [Bed Manager](./roles/bed-manager.md) | `bed_manager`, `house_supervisor`, `capacity_lead`, `ops_leader` | Skeleton ready (`screens pending redesign`) |
| [Perioperative Manager](./roles/perioperative-manager.md) | `periop_manager`, `or_nurse` (`perioperative_nurse`) | Skeleton ready (`screens pending redesign`) |
| [Emergency Lead](./roles/emergency-lead.md) | `ed_nurse` (`emergency_nurse`), `emergency_physician` | Skeleton ready (`screens pending redesign`) |
| [Transport and Staffing Coordinator](./roles/transport-and-staffing.md) | `transport_dispatcher`, `transfer_center`, `transport`, `staffing_coordinator` | Skeleton ready (`screens pending redesign`) |
| [Ancillary Leads](./roles/ancillary-leads.md) | `radiologist`, `radiologic_technologist`, `ct_technologist`, `mri_technologist`, `sonographer`, `medical_laboratory_scientist`, `pharmacist`, `pharmacy_technician`, `pi_lead`, plus mobile-only `evs` cross-reference | Skeleton ready (`screens pending redesign`) |
| [Executive](./roles/executive.md) | `executive`, `user` (read-only baseline) | Skeleton ready (`screens pending redesign`) |
| [Administrator](./roles/administrator.md) | `super_admin`, `admin`, `superuser`, `identity_admin`, `privilege_admin`, `facility_admin`, `cockpit_policy_steward`, `ai_governance_steward`, `auditor`, `integration_admin`, `integration_operator`, `integration_approver`, `data_steward`, `care_pathway_*` | Skeleton ready (`screens pending redesign`) |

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
| 1 | **Cockpit** | [§1 Cockpit & Shell](./capability-reference.md#1-cockpit-and-shared-shell) | `screens pending redesign` |
| 2 | **Capacity** (RTDC, Flow 4D, Virtual Rounds) | [§2 Capacity](./capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds) | `screens pending redesign` |
| 3 | **Perioperative** | [§3 Perioperative](./capability-reference.md#3-perioperative) | `screens pending redesign` |
| 4 | **Emergency** | [§4 Emergency](./capability-reference.md#4-emergency) | `screens pending redesign` |
| 5 | **Transport and Staffing** | [§5 Transport and Staffing](./capability-reference.md#5-transport-and-staffing) | `screens pending redesign` |
| 6 | **Ancillary** (Radiology, Lab, Pharmacy, EVS) | [§6 Ancillary](./capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs) | `screens pending redesign` |
| 7 | **Home and Patient Messages** | [§7 Home and Patient Messages](./capability-reference.md#7-home-and-patient-messages) | `screens pending redesign` |
| 8 | **Analysis and Improvement** (Analytics, Arena, PDSA, Care Pathways) | [§8 Analysis and Improvement](./capability-reference.md#8-analysis-and-improvement) | `screens pending redesign` |
| 9 | **Administration** (Admin & Integrations) | [§9 Administration](./capability-reference.md#9-administration-and-integrations) | `screens pending redesign` |
