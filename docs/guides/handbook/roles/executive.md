# Executive Handbook

**Covered Role Codes:** `executive`, `user` (read-only baseline)  
**Scope:** Staff desktop web application and executive wall displays (excludes Hummingbird mobile and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Hospital executives (COO, CNO, CMO, VP of Operations) and read-only observers use Zephyrus at the **Command** and **Study** altitudes: reviewing the daily Executive Brief, monitoring house-wide health and OKRs on the Command Cockpit, evaluating retrospective utilization and turnaround trends across RTDC, Perioperative, ED, and Ancillary domains, and testing strategic capacity investments in the Scenario Workbench.

- **Key operational posture:** Primarily read-only visibility across operational and analytical surfaces. Executives do not execute front-line dispatch, bed placement, or identity-administration mutations unless granted dedicated administrative roles.

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor the Command Cockpit & wall display** | How is the hospital performing today across capacity, ED, perioperative, flow, and quality alerts? | `GET /dashboard` (`?display=wall`, `?drill=*`) | Authenticated staff | `recorded (demo fallback)` — live snapshots; 90-day sparklines and missing OKRs (`okr.hcahps`, etc.) labeled `provenance: 'demo'` until historical depth matures; flag: `none` | `screens pending redesign` |
| **Read the Executive Brief** | What are the top operational risks, causal attributions, and recommended actions for leadership today? | `GET /ops/executive-brief` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Inspect Agent Inbox governance state** | What AI-assisted or rule-generated operational drafts are pending or decided by operational leaders? | `GET /ops/agent-inbox` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can I ask Eddy for a concise house-wide operational briefing? | Global shell dock (`/api/eddy/*`) | Authenticated staff | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review RTDC capacity & performance trends** *(Study altitude)* | How are occupancy, throughput, length of stay, and resource utilization trending across facilities and units? | `GET /rtdc/analytics/utilization`, `/performance`, `/resources`, `/trends` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Review multi-day capacity forecasts** | What demand and resource pressure is projected across the upcoming week? | `GET /rtdc/predictions/demand`, `/rtdc/predictions/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 3. Perioperative
*Reference: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review surgical asset & block performance** *(Study altitude)* | Are surgical blocks, prime-time OR hours, and turnover times meeting strategic efficiency targets? | `GET /analytics/block-utilization`, `/analytics/or-utilization`, `/analytics/primetime-utilization`, `/analytics/room-running`, `/analytics/turnover-times` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 4. Emergency
*Reference: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review ED wait-time & crowding trends** *(Study altitude)* | How are ED wait times, boarding hours, and resource utilization evolving over time? | `GET /ed/analytics/wait-time`, `/ed/analytics/resources` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review transport & staffing office posture** | Are transport response times or nursing coverage gaps constraining system throughput? | `GET /transport/analytics`, `/staffing` | Authenticated staff | `recorded` (synthetic staffing assumptions under `DEMO_MODE`); flag: `none` | `screens pending redesign` |

### 6. Ancillary
*Reference: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review department turnaround benchmarks** *(Study altitude)* | How are Radiology, Interventional Radiology, Laboratory, and Pharmacy turnaround times performing? | `GET /analytics/radiology-tat`, `/analytics/ir-utilization`, `/analytics/lab-tat`, `/analytics/pharmacy-tat` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

### 7. Home and Patient Messages
*Reference: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor Virtual Ward capacity & safety posture** | How many acute patients are cared for in Hospital-at-Home and how is the program scaling? | `GET /home/command`, `/home/census` | Authenticated staff | `recorded`; **`HOME_HOSPITAL_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review Operations Intelligence & Opportunity Portfolio** | Where are the highest-value throughput opportunities and how trustworthy is our underlying operational data? | `GET /analytics`, `/analytics/live`, `/analytics/retrospective`, `/analytics/predictive`, `/analytics/process-intelligence`, `/analytics/opportunities`, `/analytics/data-quality` | Authenticated staff | `recorded` (Predictive includes labeled `simulated` surge heuristic; Opportunity Portfolio uses rule-assigned priority confidence constants); flag: `none` | `screens pending redesign` |
| **Model strategic capacity scenarios** | What is the projected impact of bed expansion, discharge acceleration, or surgical schedule changes? | `GET /analytics/workbench` | Authenticated staff | **`simulated`** (interactive what-if bed/capacity simulation constants); flag: `none` | `screens pending redesign` |
| **Review Patient-Flow Arena & PDSA portfolio** | Which multi-department process deviations and active improvement cycles are delivering results? | `GET /analytics/arena`, `/improvement/active`, `/improvement/opportunities`, `/improvement/pdsa` | Authenticated staff | `recorded`; **`ARENA_ENABLED` (`disabled by default`)** | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Provides executive read-only briefings and drill-down summaries; never executes operational changes automatically. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** CMS HCAHPS & quality bundle governance (Surviving Sepsis Campaign, WHO Hand Hygiene), IHI RTDC, NEDOCS, AACD surgical utilization metrics, CMS GMLOS, and OCEL 2.0 process intelligence. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
