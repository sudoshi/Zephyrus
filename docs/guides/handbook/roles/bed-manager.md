# Bed Manager Handbook

**Who this guide is for:** Bed managers, house supervisors, capacity leads, and operations leaders.  
**Scope:** Staff desktop web application and command-center wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit and Decision Queue** walkthroughs ready below *(draft PR #141; screenshots pending merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Bed managers, house supervisors, and capacity leads coordinate house-wide patient flow across the Emergency Department, inpatient units, perioperative recovery, and inter-facility transfers. You chair the daily **Global Huddle**, balance predicted bed supply against incoming demand, manage bed placements and red-stretch surge plans, and coordinate urgent transport escalations.

- **Command-center wall displays:** Wall screens show the same **Needs action now** list in larger type with **no controls**, running inside a dedicated signed-in display session.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft bed-placement, step-down cohort, transport, or surge-plan proposals — every proposal waits for human approval in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Documented from draft PR #141; screenshots will be added once merged.*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of every house-wide measure outside its target band (most serious first).
2. Review each row's **measure**, **current value and target**, and **recorded owner** (or **"Not recorded"** if unassigned).
3. Five rows display initially; select **"Show N more"** to expand the full house-wide list.
4. Act directly from the row:
   - **Open the domain** (such as **Open capacity**, **Open emergency**, or **Open flow and transport**) to inspect the underlying pressure.
   - **Acknowledge** an open alert to take ownership and signal to unit leads that Capacity Operations is on it.
   - **Draft** *(shown only when Eddy is turned on)* to draft a bed-placement, transport, or surge-plan proposal for human review.
5. On **command-center wall displays**, **Needs action now** shows the same ranked list with **no controls**.

### Deciding Items in the Decision Queue
1. Check **Waiting for a decision** beside **Needs action now** on the Cockpit and open the queue, or navigate to **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each row shows **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to inspect the supporting evidence before taking action.
4. Select **"Approve"** to authorize the action, or select **"Reject"**, add an optional reason, and confirm.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Command Cockpit & wall display** *(Cockpit, including capacity, emergency, and flow drill-downs)* | Where is hospital capacity tightest right now, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo sparklines or scorecards). Wall display shows the same list with no controls. | `Walkthrough ready (draft PR #141; screenshots pending merge)` |
| **Read the Executive Brief** *(Executive Brief — Study > Overview)* | What are the top house-wide throughput risks, drivers, and active recommendations for this shift? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review & decide drafted operational actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Which proposed bed placements, barrier escalations, or surge plans are waiting for human approval? | Your staff sign-in (human web approval governance applies). Uses live hospital records. | `Walkthrough ready (draft PR #141; screenshots pending merge)` |
| **Use Eddy for huddle prep & flow drafts** *(Eddy dock in the top bar)* | Can Eddy summarize cross-unit bottlenecks and draft a bed-placement or surge-plan recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Lead the Global Huddle** *(Global Huddle — Workspaces > Capacity)* | Does today's predicted bed supply cover ED, surgical, and transfer demand, and what is our red-stretch plan? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Assign & balance bed placements** *(Bed Placement — Workspaces > Capacity)* | Which pending admissions match available beds by level of care, isolation need, and unit acuity? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Monitor house-wide Bed Tracking** *(Bed Tracking — Workspaces > Capacity)* | Which beds are occupied, pending discharge, dirty, or blocked across all units? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Inspect cross-unit Patient Flow** *(Patient Flow 4D — Workspaces > Capacity)* | Where are patient cohorts accumulating between ED, PACU, telemetry, ICU, and discharge? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `screens pending redesign` |
| **Check Unit & Service Huddle rollups** *(Unit Huddle and Service Huddle — Workspaces > Capacity)* | Which units or services still have unresolved discharge barriers ahead of the Global Huddle? | Your staff sign-in. Uses live hospital records (Service Huddle includes optional labeled simulated planning aids). | `screens pending redesign` |
| **Review capacity, resource, discharge & stay-risk forecasts** *(Demand Forecast, Resource Planning, Discharge Priorities, and Risk Assessment — Workspaces > Capacity)* | What is the 24-to-72-hour admission/discharge gap, and where will bed or staffing bottlenecks emerge? | Your staff sign-in. Uses live hospital records. Risk Assessment is an operational proxy, not a validated clinical readmission score. | `screens pending redesign` |
| **Check house-wide ancillary waits** *(Ancillary Services — Workspaces > Capacity)* | Are imaging, lab, or pharmacy turnaround delays holding up bed releases? | Your staff sign-in. Uses live unit lists with simulated per-unit wait-time estimates. | `screens pending redesign` |
| **Review historical capacity trends** *(RTDC Utilization, RTDC Performance, RTDC Resource Analytics, and RTDC Trends — Study > Analytics)* | How have occupancy, census, and discharge-before-noon trended over recent weeks? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check surgical inpatient bed demand** *(Room Status, Case Management, and Demand Analysis — Workspaces > Perioperative)* | How many scheduled OR cases today will need inpatient or ICU beds after PACU? | Your staff sign-in. Uses live surgical records; Room Status currently runs on a simulated daytime operative clock with a demo care-team roster. | `screens pending redesign` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor ED boarding & crowding** *(Triage, Resource Management, and Patient Flow — Workspaces > Emergency)* | How many ED boarders are waiting for inpatient beds, and what is the current crowding level? | Your staff sign-in. Uses live hospital records (rehearsal environments label demo fields; Patient Flow includes simulated ambient signals). | `screens pending redesign` |
| **Check near-term ED arrival & acuity forecasts** *(Arrival and Acuity — Workspaces > Emergency)* | Is an afternoon or evening arrival surge expected to raise inpatient bed demand? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Coordinate priority transport & transfers** *(Dispatch, Inpatient, Discharge, and Transfers — Workspaces > Transport)* | Are transport queues or inter-facility transfer requests slowing down bed turnover? | Your staff sign-in; creating requests needs the transport request permission and dispatching needs the transport dispatch permission. Uses live records except Transfers, which currently uses a simulated regional facility network. | `screens pending redesign` |
| **Verify staffed-bed capacity** *(Staffing Office — Workspaces > Staffing)* | Are any beds constrained or closed by shift nursing staffing gaps? | Your staff sign-in. Uses live hospital records (rehearsal environments label synthetic workforce assumptions). | `screens pending redesign` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track Virtual Ward decant capacity** *(Virtual Ward Command, Virtual Bed Board, and Referrals & Eligibility — Workspaces > Home Hospital)* | How many inpatient beds can be freed by moving eligible acute patients to Hospital-at-Home? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Model bed-capacity what-if scenarios** *(Scenario Workbench and Predictive Planning — Study > Analytics)* | What happens to boarding if we open flex beds or accelerate morning discharges? | Your staff sign-in. Uses simulated planning models and labeled surge heuristics. | `screens pending redesign` |
| **Inspect patient-flow process maps** *(Patient-Flow Arena — Study > Analytics)* | Where do real patient journeys deviate from expected flow paths across departments? | Your staff sign-in. Uses de-identified process logs. Off unless your hospital has turned it on. | `screens pending redesign` |

---

## Methods & Operational Notes

House-wide capacity workflows use the IHI RTDC 4-step huddle cycle, the standard NEDOCS crowding score, flap-damped Cockpit alert rules, CMS length-of-stay benchmarks paired with an operational stay-risk proxy, and an institutional acuity-weighted nursing capacity heuristic. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
