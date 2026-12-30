# Emergency Lead Handbook

**Covered Role Codes:** `ed_nurse` (`emergency_nurse`), `emergency_physician`  
**Scope:** Staff desktop web application and ED charge wall displays (excludes Hummingbird mobile and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Emergency Department charge nurses, triage leads, and attending physicians use Zephyrus to monitor live crowding (NEDOCS), triage acuity (ESI 1–5), active treatment bays, boarding pressure, ancillary turnaround dependencies (STAT labs and imaging), arrival/acuity predictions, and (when enabled) Hospital-at-Home referrals directly from the ED.

- **Key operational capabilities:** `requestTransportOperations` (ED-to-inpatient and imaging transport), `viewAncillaryPatientDetail` / `manageAncillaryBarriers` (STAT lab/imaging bottleneck escalation), and `useEddyActions` (when Eddy is enabled, including surge-plan and barrier drafts for human approval).
- **Clinical safety notice:** Triage and treatment boards never simulate patient names, vital signs, or diagnoses. Unrecorded ESI levels display `"No ESI recorded"`.

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor Emergency Cockpit drill-down** | What is our live NEDOCS score, waiting-room count, boarding count, and left-without-being-seen risk? | `GET /dashboard?drill=ed` | Authenticated staff | `recorded (demo fallback)`; flag: `none` | `screens pending redesign` |
| **Review shift briefs & approval queue** | Are there pending surge or bed-placement recommendations needing ED leadership review? | `GET /ops/executive-brief`, `/ops/agent-inbox` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can Eddy brief the ED shift change or draft a surge/barrier proposal? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Check house-wide bed availability & Global Huddle plan** | When will inpatient beds open for current ED boarders? | `GET /rtdc/bed-tracking`, `/rtdc/bed-placement`, `/rtdc/global-huddle` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 4. Emergency
*Reference: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Manage the ED Triage Board** | Who is waiting to be seen, what is the ESI 1–5 distribution, and what is our current NEDOCS crowding band? | `GET /ed/operations/triage` | Authenticated staff | `recorded (demo fallback)` (`NedocsService`, `TriageService`; unrecorded fields filled only in `DEMO_MODE` with `SimulatedFieldsNote`); flag: `none` | `screens pending redesign` |
| **Track ED Treatment areas** | Which active treatment bays are waiting on disposition, consults, labs, or imaging? | `GET /ed/operations/treatment` | Authenticated staff | `recorded (demo fallback)`; flag: `none` | `screens pending redesign` |
| **Monitor ED Resource Management** | How are ED bays, trauma rooms, and staffing matched to live patient load? | `GET /ed/operations/resources` | Authenticated staff | `recorded (demo fallback)`; flag: `none` | `screens pending redesign` |
| **Inspect ED Patient Flow (4D)** | Where are ED cohorts stalling between arrival, triage, rooming, disposition, and inpatient admission? | `GET /ed/analytics/flow` | Authenticated staff (patient-level dots gated by flow lens) | `recorded` + **`simulated`** ambient signals; conformance & pathway overlays **`disabled by default`** | `screens pending redesign` |
| **Review ED arrival, acuity & resource predictions** | What arrival volume and ESI mix are forecast over the next shift, and how should ED bays/staff flex? | `GET /ed/predictions/arrival`, `/ed/predictions/acuity`, `/ed/predictions/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze ED wait-time & resource trends** | How have door-to-provider, door-to-disposition, and boarding hours trended over time? | `GET /ed/analytics/wait-time`, `/ed/analytics/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Request ED patient transport & coordinate EMS / transfers** | How do I dispatch imaging/admission transport or view inbound EMS and outgoing transfer activity? | `GET /transport/requests`, `/transport/ems`, `/transport/transfers` | Authenticated staff; requests require `can:requestTransportOperations` | `recorded` (`/transport/transfers` uses **`simulated`** regional network fixtures); flag: `none` | `screens pending redesign` |

### 6. Ancillary
*Reference: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Track STAT imaging & critical reads** | Which ED CT/X-ray/ultrasound exams are approaching SLA breach or awaiting radiologist read? | `GET /radiology`, `/radiology/reads` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Track STAT labs & blood readiness** | Which ED specimens or decision-pending results are delaying disposition? | `GET /lab`, `/lab/pending-decisions`, `/lab/blood-bank` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded` (+ optional `simulated` AM readiness model on pending decisions); flag: `none` | `screens pending redesign` |
| **Check ED medication flow** | Are urgent first-dose or discharge medications queued in pharmacy? | `GET /pharmacy`, `/pharmacy/dispense` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (+ optional `simulated` stockout forecast on dispense); flag: `none` | `screens pending redesign` |

### 7. Home and Patient Messages
*Reference: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Screen ESI 3–5 patients for Hospital-at-Home** | Which stable ED patients qualify for direct Virtual Ward admission instead of brick-and-mortar boarding? | `GET /home/referrals`, `/home/transitions` | Authenticated staff | `recorded` (uses ESI 3–5 stability screen + CMS AHCAH waiver criteria); **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review ED bottlenecks & PDSA improvement cycles** | Where are structural ED throughput bottlenecks and how are active PDSA tests performing? | `GET /improvement/bottlenecks`, `/improvement/pdsa`, `/analytics/live` | Authenticated staff | `recorded` (`recorded (demo fallback)` on Bottlenecks); flag: `none` | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Maps `ed.*` alert keys to Tier 3 `propose_surge_plan` drafts (`can:useEddyActions`), always routed to `/ops/agent-inbox` for human review before any escalation takes effect. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** NEDOCS (`0–200`, 6 Weiss bands, 36h lookback), Emergency Severity Index (ESI 1–5, AHRQ/ENA), Surviving Sepsis Campaign bundle monitoring (when quality alerts fire), and CMS AHCAH Hospital-at-Home referral screening. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
