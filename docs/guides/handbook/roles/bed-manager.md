# Bed Manager Handbook

**Covered Role Codes:** `bed_manager`, `house_supervisor`, `capacity_lead`, `ops_leader`  
**Scope:** Staff desktop web application and command-center wall displays (excludes Hummingbird mobile and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Bed managers, house supervisors, and capacity leads orchestrate house-wide patient flow across ED, inpatient units, perioperative recovery, and inter-facility transfers. They chair the daily **Global Huddle**, balance bed supply against predicted demand, coordinate red-stretch surge responses, and direct bed placement and transport escalations.

- **Key operational capabilities:** `requestTransportOperations`, `manageTransportDispatch` (where granted for flow escalation), `useEddyActions` (when Eddy is enabled, including bed placement and surge-plan drafts for human approval), and house-wide Cockpit / RTDC / Flow 4D visibility.
- **Wall-display mode:** Command-center wall screens run `/dashboard?display=wall` (unauthenticated wall displays are not used; displays run inside a dedicated read-only authenticated display session).

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor house-wide Command Cockpit & wall display** | Where is capacity tightest across the house right now, and which alerts have persisted past hysteresis thresholds? | `GET /dashboard` (`?display=wall`, `?drill=rtdc`, `?drill=ed`, `?drill=flow`) | Authenticated staff | `recorded (demo fallback)` — live `ops.*`/`prod.*` snapshots; sparklines/unrecorded OKRs labeled demo | `screens pending redesign` |
| **Read the shift Executive Brief** | What are the top house-wide throughput risks, attribution drivers, and active recommendations? | `GET /ops/executive-brief` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Review & decide Agent Inbox drafts** | Which proposed bed placements, barrier escalations, or surge plans are awaiting human approval? | `GET /ops/agent-inbox` | Authenticated staff (human web approval governance) | `recorded`; flag: `none` | `screens pending redesign` |
| **Use Eddy 2.0 for house-wide huddle prep** | Can Eddy summarize cross-unit bottlenecks and draft a bed-placement or surge-plan recommendation? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Lead the Global Huddle** | Does today's predicted bed supply cover ED, surgical, and transfer demand, and what is our red-stretch plan? | `GET /rtdc/global-huddle` | Authenticated staff | `recorded` (`ReconciliationService`, `HouseCensusService`, `BarrierService`); flag: `none` | `screens pending redesign` |
| **Assign & balance bed placements** | Which pending admissions match available beds by level of care, isolation, and unit acuity? | `GET /rtdc/bed-placement` | Authenticated staff | `recorded` (`BedPlacementService`, `AcuityService`); flag: `none` | `screens pending redesign` |
| **Monitor house-wide Bed Tracking** | Which beds are occupied, pending discharge, dirty, or blocked across all units? | `GET /rtdc/bed-tracking` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Inspect cross-unit Patient Flow 4D** | Where are cohorts accumulating between ED, PACU, telemetry, ICU, and discharge? | `GET /rtdc/patient-flow-navigator` | Authenticated staff (patient-level dots gated by flow lens) | `recorded` + **`simulated`** ambient signals; conformance & pathway overlays **`disabled by default`** | `screens pending redesign` |
| **Inspect Unit & Service Huddle rollups** | Which units or services have unresolved discharge barriers before the Global Huddle? | `GET /rtdc/unit-huddle`, `/rtdc/service-huddle` | Authenticated staff | `recorded` (`/service-huddle` has `recorded (demo fallback)` + optional `simulated` planning aids); flag: `none` | `screens pending redesign` |
| **Review RTDC demand, resource, discharge & risk forecasts** | What is the 24–72 hour admission/discharge gap and where will staffing or bed bottlenecks emerge? | `GET /rtdc/predictions/demand`, `/rtdc/predictions/resources`, `/rtdc/predictions/discharge`, `/rtdc/predictions/risk` | Authenticated staff | `recorded` (Risk Assessment is an operational proxy, not a validated clinical readmission score); flag: `none` | `screens pending redesign` |
| **Review RTDC ancillary wait overview** | Are imaging, lab, or pharmacy delays holding up discharge capacity house-wide? | `GET /rtdc/ancillary-services` | Authenticated staff | `recorded` unit list + **`simulated`** per-unit wait times; flag: `none` | `screens pending redesign` |
| **Review RTDC Study-altitude trends** | How have occupancy, midnight census, and discharge-before-noon trended over recent weeks? | `GET /rtdc/analytics/utilization`, `/performance`, `/resources`, `/trends` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 3. Perioperative
*Reference: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Check downstream surgical inpatient demand** | How many scheduled OR cases today require inpatient or ICU beds post-PACU? | `GET /operations/room-status`, `/operations/cases`, `/predictions/demand` | Authenticated staff | `recorded` (Room Status includes **`simulated`** daytime operative clock & demo care-team roster); flag: `none` | `screens pending redesign` |

### 4. Emergency
*Reference: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor ED boarding & NEDOCS pressure** | How many ED boarders are waiting for inpatient beds and what is the current NEDOCS band? | `GET /ed/operations/triage`, `/ed/operations/resources`, `/ed/analytics/flow` | Authenticated staff | `recorded (demo fallback)` on triage/resources; `recorded` + `simulated` ambient signals on flow; flag: `none` | `screens pending redesign` |
| **Check near-term ED arrival & acuity forecast** | Is an afternoon or evening arrival surge expected to increase inpatient bed demand? | `GET /ed/predictions/arrival`, `/ed/predictions/acuity` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Coordinate high-priority bed-turn transport & transfers** | Are transport queues or inter-facility transfer requests stalling bed throughput? | `GET /transport/dispatch`, `/transport/transfers`, `/transport/inpatient`, `/transport/discharge` | Authenticated staff; dispatch mutations require `can:manageTransportDispatch`; requests require `can:requestTransportOperations` | `recorded` except `/transport/transfers` which uses **`simulated`** regional network fixtures (`phase8-network-v1`); flag: `none` | `screens pending redesign` |
| **Verify staffed-bed capacity** | Are beds closed or constrained by nursing staffing gaps? | `GET /staffing` | Authenticated staff | `recorded` (synthetic assumptions under `DEMO_MODE`); flag: `none` | `screens pending redesign` |

### 7. Home and Patient Messages
*Reference: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Track Virtual Ward decant capacity** | How many brick-and-mortar inpatient beds can be relieved via Hospital-at-Home referrals? | `GET /home/command`, `/home/census`, `/home/referrals` | Authenticated staff | `recorded`; **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Test bed-capacity what-if scenarios** | What happens to boarding if we open flex beds or accelerate morning discharges? | `GET /analytics/workbench`, `/analytics/predictive` | Authenticated staff | **`simulated`** (Scenario Workbench constants; labeled surge heuristic on Predictive); flag: `none` | `screens pending redesign` |
| **Inspect OCEL patient-flow conformance (Arena)** | Where do real patient journeys deviate from expected flow paths? | `GET /analytics/arena` | Authenticated staff | `recorded` (de-identified OCEL 2.0); **`ARENA_ENABLED` (`disabled by default`)** | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Supports Tier 3 high/critical drafts (`propose_bed_placement`, `propose_surge_plan`) and Tier 2 decant drafts (`propose_stepdown_cohort`, `propose_transport_dispatch`) when `can:useEddyActions` is granted. All proposals require human approval in `/ops/agent-inbox`. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** IHI RTDC 4-step huddle cycle, NEDOCS (`0–200` Weiss bands), Cockpit alert hysteresis (`open_holds=2`, `clear_holds=3`), CMS GMLOS + operational discharge risk proxy, and acuity-weighted nursing capacity heuristic. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
