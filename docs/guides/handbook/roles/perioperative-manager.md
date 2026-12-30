# Perioperative Manager Handbook

**Covered Role Codes:** `periop_manager`, `or_nurse` (`perioperative_nurse`)  
**Scope:** Staff desktop web application and surgical suite wall displays (excludes Hummingbird mobile and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Perioperative managers, OR board runners, and surgical nursing leaders use Zephyrus to run daily operating room status, manage block schedules and add-on cases, monitor first-case on-time starts (FCOTS) and room turnovers, forecast surgical demand and staffing, and coordinate downstream PACU-to-inpatient bed availability with Capacity Operations.

- **Key operational capabilities:** `writeOrCases` (OR case creation/updates on case management APIs), `requestTransportOperations` (pre-op / post-op patient transport), and `useEddyActions` (when Eddy is enabled).

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor Perioperative Cockpit drill-down** | How is the OR suite tracking against today's schedule, FCOTS, turnover targets, and PACU hold alerts? | `GET /dashboard?drill=periop` | Authenticated staff | `recorded (demo fallback)`; flag: `none` | `screens pending redesign` |
| **Review operational briefs & approvals** | Are there perioperative recommendations or cross-department actions pending approval? | `GET /ops/executive-brief`, `/ops/agent-inbox` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can Eddy summarize today's OR delays, turnover outliers, or PACU holds? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Verify inpatient & ICU bed availability for post-op patients** | Will surgical admissions have clean inpatient/ICU beds ready when cases exit PACU? | `GET /rtdc/bed-tracking`, `/rtdc/global-huddle`, `/rtdc/service-huddle` | Authenticated staff | `recorded` (`/service-huddle` has `recorded (demo fallback)` + optional `simulated` planning aids); flag: `none` | `screens pending redesign` |

### 3. Perioperative
*Reference: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run the live OR Room Status board** | Which rooms are in surgery, turning over, delayed, or idle right now? | `GET /operations/room-status` | Authenticated staff | `recorded` + **`simulated`** (uses a simulated daytime operative clock & deterministic demo care-team roster; live OR clock is `planned`); flag: `none` | `screens pending redesign` |
| **Manage the surgical Block Schedule** | Which surgical services hold today's and upcoming OR blocks, and where can unused block time be released? | `GET /operations/block-schedule` | Authenticated staff | `recorded` (`prod.block_templates`, `prod.or_cases`); flag: `none` | `screens pending redesign` |
| **Manage surgical cases & add-ons** | How do I inspect, update, or coordinate scheduled and add-on OR cases? | `GET /operations/cases` | Authenticated staff; case write mutations require `can:writeOrCases` | `recorded` (`prod.or_cases`, `prod.or_logs`); flag: `none` | `screens pending redesign` |
| **Forecast OR utilization, demand & resources** | What surgical volume, room utilization, and staffing demand are projected over the upcoming window? | `GET /predictions/forecast`, `/predictions/demand`, `/predictions/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze block, OR & prime-time utilization** | Which services consistently under- or over-utilize allocated block and prime-time hours? | `GET /analytics/block-utilization`, `/analytics/or-utilization`, `/analytics/primetime-utilization` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze room-running & turnover times** | What are our median vs. mean wheels-out to wheels-in turnover times and late room-running patterns? | `GET /analytics/room-running`, `/analytics/turnover-times` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Request pre-op & post-op patient transport** | How do we call patients to pre-op holding or move PACU patients to inpatient units? | `GET /transport/requests`, `/transport/inpatient` | Authenticated staff; creation requires `can:requestTransportOperations` | `recorded`; flag: `none` | `screens pending redesign` |
| **Review perioperative staffing coverage** | Are OR and PACU nursing/tech shift slots covered? | `GET /staffing` | Authenticated staff | `recorded` (synthetic assumptions under `DEMO_MODE`); flag: `none` | `screens pending redesign` |

### 6. Ancillary
*Reference: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Confirm Blood Bank & pre-op lab readiness** | Are type-and-screen / crossmatch units and pre-op lab specimens ready before incision? | `GET /lab/blood-bank`, `/lab/pending-decisions` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (+ optional `simulated` AM readiness model on pending decisions); flag: `none` | `screens pending redesign` |
| **Review Interventional Radiology (IR) suite utilization** | How is IR suite demand interacting with procedural scheduling? | `GET /analytics/ir-utilization` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Track surgical throughput PDSA cycles** | How do we measure a turnover-reduction or FCOTS improvement cycle? | `GET /improvement/pdsa`, `/improvement/bottlenecks`, `/improvement/root-cause` | Authenticated staff | `recorded` (`recorded (demo fallback)` on Bottlenecks & Root Cause); flag: `none` | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Can summarize OR utilization, turnover bottlenecks, and downstream bed holds, and draft `flag_barrier` or `propose_transport_dispatch` proposals (`can:useEddyActions`) for human review in `/ops/agent-inbox`. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** AACD Procedural Times Glossary definitions for block utilization, prime-time utilization, FCOTS, and room turnover (`PERCENTILE_CONT(0.5)` median vs. mean); `CASES_PER_OR_DAY = 5.0` capacity heuristic; AABB blood-readiness monitoring. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
