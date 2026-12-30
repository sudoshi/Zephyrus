# Transport and Staffing Coordinator Handbook

**Covered Role Codes:** `transport_dispatcher`, `transfer_center`, `transport`, `staffing_coordinator`  
**Scope:** Staff desktop web application and dispatch/staffing-office wall displays (excludes Hummingbird mobile transporter app and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

This handbook covers two tightly coupled operational logistics teams:
1. **Transport & Transfer Operations (`transport_dispatcher`, `transfer_center`, `transport`):** Queue intake, dispatcher assignment, intrahospital moves, discharge & EMS runs, care-transitions coordination, and inter-facility transfer tracking.
2. **Staffing Office (`staffing_coordinator`):** Shift-level nurse and clinical staffing coverage, open-shift fulfillment, float pool allocation, and staffing alignment coordination with facility administrators.

- **Key operational capabilities:** `requestTransportOperations`, `manageTransportDispatch`, `progressTransportOperations`, `manageStaffingOperations`, and `useEddyActions` (when Eddy is enabled). Note: Staffing Alignment Administration (`/staffing/administration`) requires `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`), typically held by enterprise/facility administrators.

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor Flow & Staffing Cockpit drill-downs** | Are transport queues or shift staffing deficits triggering house-wide flow alerts? | `GET /dashboard?drill=flow`, `GET /dashboard` | Authenticated staff | `recorded (demo fallback)`; flag: `none` | `screens pending redesign` |
| **Review drafted dispatch & huddle actions** | Did Eddy or operational rules draft a transport dispatch or staffing huddle item for human approval? | `GET /ops/agent-inbox` | Authenticated staff (human web approval rules apply) | `recorded`; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can Eddy summarize transport backlog or open shift coverage and draft a proposal? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Align transport & staffing with the Global Huddle** | Which incoming admissions, discharges, and unit openings drive peak transport and float-pool demand today? | `GET /rtdc/global-huddle`, `/rtdc/bed-tracking`, `/rtdc/predictions/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Intake & triage Transport Requests** | What new patient move requests have arrived and what priority/equipment do they need? | `GET /transport/requests` | Authenticated staff; write mutations require `can:requestTransportOperations` | `recorded` (synthetic sample button appears only when `source.synthetic = true`); flag: `none` | `screens pending redesign` |
| **Run the Transport Dispatch Board** | Which transporter or team should be assigned next, and which active jobs are overdue? | `GET /transport/dispatch` | Authenticated staff; dispatch mutations require `can:manageTransportDispatch`; job progression requires `can:progressTransportOperations` | `recorded` (`TransportOperationsService`, `TransportLifecycleService`); flag: `none` | `screens pending redesign` |
| **Monitor Inpatient, Discharge, EMS & Care Transitions queues** | How are specialized transport queues performing across internal moves, discharges, EMS, and post-acute transitions? | `GET /transport/inpatient`, `/transport/discharge`, `/transport/ems`, `/transport/care-transitions` | Authenticated staff (mutations gated by transport capabilities) | `recorded`; flag: `none` | `screens pending redesign` |
| **Coordinate Inter-Facility Transfers** | What regional transfer requests and diversion states affect our receiving or sending units? | `GET /transport/transfers` | Authenticated staff (mutations gated by transport capabilities) | **`simulated`** (regional network & diversion fixtures `phase8-network-v1` via `RegionalTransferService`); flag: `none` | `screens pending redesign` |
| **Check Transport Resources** | How many transport staff and vendor units are available versus currently assigned? | `GET /transport/resources` | Authenticated staff | **`simulated` (configured baseline)** — team/vendor totals from static `config/transport.php` minus active assignments; flag: `none` | `screens pending redesign` |
| **Review Transport Analytics** | What are our response times, completion times, and peak demand hours by origin/destination? | `GET /transport/analytics` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Operate the Staffing Office** | Which units have open nursing/clinical shifts, acuity-weighted deficits, or pending float requests? | `GET /staffing` | Authenticated staff; fulfillment actions require `can:manageStaffingOperations` | `recorded` (synthetic workforce assumptions under `DEMO_MODE`); flag: `none` | `screens pending redesign` |
| **Staffing Alignment Administration** *(Enterprise Admin gated)* | How are imported staff rosters and unit alignment templates configured? | `GET /staffing/administration` | `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) | `recorded`; flag: `none` | `screens pending redesign` |

### 7. Home and Patient Messages
*Reference: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Coordinate Hospital-at-Home field logistics** | What mobile nursing visits, equipment deliveries, and home-transfer transport runs are scheduled? | `GET /home/logistics`, `/home/transitions` | Authenticated staff | `recorded`; **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Track logistics & staffing improvement cycles** | Where are recurring transport delays or staffing bottlenecks appearing in retrospective analytics? | `GET /analytics/retrospective`, `/improvement/bottlenecks`, `/improvement/pdsa` | Authenticated staff | `recorded` (`recorded (demo fallback)` on Bottlenecks); flag: `none` | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Maps `flow.*` alerts to Tier 2 `propose_transport_dispatch` and `staffing.*` alerts to Tier 1 `propose_huddle_action` drafts (`can:useEddyActions`), always routed to `/ops/agent-inbox` for human approval. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** Acuity-weighted nursing capacity heuristic (`1.0 / 1.3 / 1.7 / 2.2`, institutional operational heuristic — not statutory staffing ratios) and IHI RTDC demand-capacity reconciliation. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
