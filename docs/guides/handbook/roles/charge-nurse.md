# Charge Nurse Handbook

**Covered Role Codes:** `charge_nurse`, `bedside_nurse`, `hospitalist`, `intensivist`, `case_manager`, `discharge_coordinator`  
**Scope:** Staff desktop web application and unit wall displays (excludes Hummingbird mobile and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Unit clinical leaders and inpatient care-team roles use Zephyrus to run shift-level Real-Time Demand & Capacity (RTDC) unit and service huddles, manage discharge barriers, coordinate inpatient and discharge transport, monitor ancillary dependencies holding up discharges, and (when enabled) participate in Virtual Rounds, Hospital-at-Home referrals, and accountable patient messaging.

- **Key operational capabilities:** `requestTransportOperations` (transport requests), `useEddyActions` (when Eddy is enabled, drafting low/medium/high-tier recommendations for human approval), `viewAncillaryPatientDetail` / `manageAncillaryBarriers` (unit-relevant clinical/ancillary coordination), and `viewPatientCommunications` / `respondPatientCommunications` (for care-team roles assigned to active Nightingale responsibility pools when enabled).
- **Important boundaries:** Operational boards do not replace the EHR clinical chart. Unrecorded clinical or demographic fields display `"Not recorded"` (or carry an explicit `SimulatedFieldsNote` only in rehearsal `DEMO_MODE`).

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Sign in & maintain credentials** | How do I sign in, complete a required password change, or update my profile? | `GET /login`, `/change-password`, `/profile` | Public (`/login`) / Authenticated staff | `recorded`; optional SSO gated by `OIDC_ENABLED` (`disabled by default`) | `screens pending redesign` |
| **Monitor unit-scoped Command Cockpit** | What is my unit's current occupancy, active alerts, and throughput posture? | `GET /dashboard` (`?drill=rtdc`) | Authenticated staff | `recorded (demo fallback)` — live snapshots; 90-day sparklines and missing OKRs marked demo until depth matures | `screens pending redesign` |
| **Review & approve drafted actions** | Are there pending operational recommendations or Eddy drafts waiting for human sign-off? | `GET /ops/agent-inbox` | Authenticated staff (human web approval rules apply) | `recorded`; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can I ask Eddy for a unit huddle briefing or draft a barrier/transport recommendation? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run the Unit Huddle** | Which patients on my unit are predicted to discharge today, and what barriers need escalation? | `GET /rtdc/unit-huddle` | Authenticated staff | `recorded` (`BarrierService`, `AcuityService`, `ReconciliationService`); flag: `none` | `screens pending redesign` |
| **Run the Service Huddle** | Across a medical or surgical service line, which discharges are on track or blocked? | `GET /rtdc/service-huddle` | Authenticated staff | `recorded (demo fallback)` + optional `simulated` planning aids (`SimulatedFieldsNote`); flag: `none` | `screens pending redesign` |
| **Track unit beds & pending transfers** | Which beds are occupied, dirty, reserved, or ready for incoming admissions? | `GET /rtdc/bed-tracking` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Inspect patient flow bottlenecks (4D)** | Where are unit-bound or discharging patients stalling across hospital stages? | `GET /rtdc/patient-flow-navigator` | Authenticated staff (patient-level dots gated by flow lens) | `recorded` + `simulated` ambient signals; conformance & pathway overlays **`disabled by default`** | `screens pending redesign` |
| **Coordinate Interdisciplinary Virtual Rounds** | What is our bedside rounding order, estimated arrival times, and multidisciplinary input checklist? | `GET /rtdc/virtual-rounds` | Authenticated staff | `recorded`; **`VIRTUAL_ROUNDS_ENABLED` (`disabled by default`)** | `screens pending redesign` |
| **Review unit ancillary waits (RTDC view)** | Which imaging, lab, or pharmacy turnaround delays are holding up unit discharges? | `GET /rtdc/ancillary-services` | Authenticated staff | `recorded` units + **`simulated`** per-unit wait times; flag: `none` | `screens pending redesign` |
| **Prioritize discharges & review operational risk** | Which patients have the highest discharge priority or extended-stay risk proxy? | `GET /rtdc/predictions/discharge`, `/rtdc/predictions/risk` | Authenticated staff | `recorded` (Risk Assessment is an operational proxy, not a validated clinical readmission score); flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Submit & track patient transport requests** | How do I request intrahospital or discharge transport for a patient on my unit? | `GET /transport/requests`, `/transport/inpatient`, `/transport/discharge`, `/transport/care-transitions` | Authenticated staff; creation requires `can:requestTransportOperations` | `recorded`; flag: `none` | `screens pending redesign` |
| **Check unit staffing coverage** | What is our current shift nursing coverage and open fulfillment status? | `GET /staffing` | Authenticated staff | `recorded` (synthetic assumptions under `DEMO_MODE`); flag: `none` | `screens pending redesign` |

### 6. Ancillary
*Reference: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Check discharge medication readiness** | Are discharge prescriptions reconciled, filled, and ready for patient release? | `GET /pharmacy/discharge-meds` | Authenticated staff (`viewAncillaryPatientDetail` for patient detail) | `recorded`; flag: `none` | `screens pending redesign` |
| **Check pending lab & imaging dependencies** | Are critical or decision-pending lab results and diagnostic reads holding up a discharge decision? | `GET /lab/pending-decisions`, `/radiology/reads` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (+ optional `simulated` lab AM readiness model, labeled); flag: `none` | `screens pending redesign` |
| **EVS bed cleaning turns (mobile boundary)** | How are room clean requests worked by Environmental Services? | *No desktop page* (Hummingbird mobile + `/api/evs/*`) | Mobile roles (`mobileRead` / `mobileAct`) | `recorded` — out of desktop web scope | `out of web scope` |

### 7. Home and Patient Messages
*Reference: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Screen & refer patients to Hospital-at-Home** | Is an eligible inpatient or ED patient appropriate for Virtual Ward transfer? | `GET /home/referrals`, `/home/transitions` | Authenticated staff | `recorded`; **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |
| **Monitor Virtual Ward patients (when assigned)** | Which Hospital-at-Home patients have rising HEWS alerts or pending field visits? | `GET /home/command`, `/home/census`, `/home/logistics` | Authenticated staff | `recorded`; **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |
| **Respond to Nightingale patient messages** | Which patient questions are assigned to my unit's clinical responsibility pool? | `GET /patient-communications` | `can:viewPatientCommunications` (read); `can:respondPatientCommunications` + active pool membership (reply/claim/close) | `recorded` (content-free inbox projection, `no-store` headers); **`NIGHTINGALE_*` flags (`disabled by default`)** | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Log & track unit PDSA improvement cycles** | How do we test a discharge or rounding workflow change and review bottleneck trends? | `GET /improvement/pdsa`, `/improvement/active`, `/improvement/bottlenecks` | Authenticated staff | `recorded` (`recorded (demo fallback)` on Bottlenecks); flag: `none` | `screens pending redesign` |
| **View Pathway Journey Demo (educational)** | How is an upcoming DRG care pathway journey structured? | `GET /care-pathways/demo` | Authenticated staff | **`simulated`** (`heart-failure-awareness-demo-v1`); **`CARE_PATHWAYS_DEMO_ENABLED` (`disabled by default`)** | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** When enabled and authorized (`can:useEddyActions`), clinical leaders can draft low-tier (`flag_barrier`, `propose_huddle_action`) or medium-tier (`propose_transport_dispatch`, `propose_hah_enrollment`) proposals. Every draft enters `/ops/agent-inbox` for human approval — Eddy never alters bed assignments or clinical records directly. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** IHI RTDC huddle cadence, CMS GMLOS & operational discharge risk proxy (not LACE/HOSPITAL), acuity-weighted nursing capacity heuristic (`1.0 / 1.3 / 1.7 / 2.2`), Virtual Rounds deterministic priority & ETA model, and HEWS (NEWS2-derived 5-vital subset) for Hospital-at-Home. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
