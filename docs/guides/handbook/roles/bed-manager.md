# Bed Manager Handbook

**Who this guide is for:** Bed managers, house supervisors, capacity leads, and operations leaders.  
**Scope:** Staff desktop web application and command-center wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Bed managers, house supervisors, and capacity leads coordinate house-wide patient flow across the Emergency Department, inpatient units, perioperative recovery, and inter-facility transfers. You chair the daily **Hospital Bed Meeting (Global Huddle)**, balance predicted bed supply against incoming demand, assign safe beds, and coordinate urgent transport escalations.

- **Command-center wall displays:** Wall screens show the same **Needs action now** list in larger type with **no controls**, running inside a dedicated signed-in display session.
- **Durations:** Elapsed times past one minute show hours and minutes only (for example, *"16 hr 23 min"*, never seconds).
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft bed-placement, step-down cohort, transport, or surge-plan proposals — every proposal waits for human approval in the Decision Queue.

---

## Walkthroughs by Area

### Cockpit, Executive Brief & Decision Queue
- **Cockpit ("Needs action now"):** Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of every house-wide measure outside its target band (most serious first). Review each row's **measure**, **current value and target**, and **recorded owner** (or **"Not recorded"**). Five rows display initially; select **"Show N more"** to expand. Select **Open the domain** to inspect detail, **Acknowledge** an open alert to take ownership, or **Draft** *(when Eddy is turned on)* to propose a bed-placement, transport, or surge action. On **command-center wall displays**, **Needs action now** shows the same ranked list with **no controls**.
- **Executive Brief** *(Study > Overview)*: Review **Situation**, **Recommended plan**, **Measured impact**, **Source lineage & trust**, and **Governance trace** for a shift-level summary of house-wide throughput risks and drivers.
- **Decision Queue** *(Waiting for a decision on Cockpit; **Decision Queue** under **Study > Overview**, formerly Agent Inbox)*: Each row shows **risk in words**, **owner**, and **waiting time**. Select **"Review and decide"** to inspect the supporting evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

### Capacity Operations (Bed Placement, Huddles, Bed Tracking, Forecasts & Trends)
- **Bed Placement** *(Workspaces > Capacity)*: Left panel lists **Waiting for a bed** longest wait first (source, wait time in hours and minutes, required unit type, acuity tier, isolation, service). Select a request to load **Safe beds** on the right (up to four ranked safe beds first; top match labeled **"Best fit"** with fit score, safety checks, and plain-language fit factors like *Right unit type*, *Nursing capacity for this acuity*, *Unit has room*, *Keeps isolation rooms free*). Nothing is assigned automatically: select **"Assign this bed"** (picking a non-top bed records an override), **"Show more of the N other safe beds"**, or **"None of these fit"** + optional reason + **"Record"** (keeps the request waiting). Expand **"N open beds ruled out"** for exclusion reasons.
- **Hospital Bed Meeting / Global Huddle** *(Workspaces > Capacity)*: Review **System roll-up** (**Net Bed Need** and **Beds short across units** by 2 pm; incomplete units are called out rather than showing an all-clear). If Hospital-at-Home is turned on, check **Home decant**. Work down **Unit bed need** (units **short of beds first**, showing open beds now, expected discharges, expected admissions, and bed need by 2 pm).
- **Unit & Service Huddles** *(Workspaces > Capacity)*: Confirm units completed **Step 1** (expected discharges by 2 pm), **Step 2** (expected admissions by 2 pm), and **"Step 3: Compute bed-need"**, and clear resolved barriers (**"Mark resolved"**). On Service Huddle, filter **Units and Departments** by unit or service and treat any **Lab readiness forecast — planning aid (synthetic)** card as a planning estimate only.
- **Bed Tracking & Patient Flow 4D** *(Workspaces > Capacity)*: **Bed Tracking** summarizes **Capacity**, **Pending flow**, and **Census by unit**. **Patient Flow 4D** tracks cohort bottlenecks across ED, PACU, telemetry, ICU, and discharge (patient-level views require flow-lens access; ambient signals are simulated; conformance and pathway overlays are off unless turned on).
- **Discharge Priorities & Capacity Forecasts** *(Workspaces > Capacity)*: **Discharge Priorities** opens on the most urgent non-empty **Priority 1–4** tier (estimated operational ranking, not a clinical assessment) with Hospital/Service/Unit filters, clickable ancillary readiness checks, and transport/staffing links. **Demand Forecast** compares predicted demand vs. available capacity by unit and source; **Resource Planning** compares demand vs. staffed capacity and recommended staffing; **Risk Assessment** shows operational stay-risk stratification (not a validated clinical readmission score); **Ancillary Services** shows simulated per-unit wait-time estimates alongside live unit lists.
- **Capacity Trends** *(RTDC Utilization, Performance, Resource Analytics, Trends — Study > Analytics)*: Review house and unit occupancy, length of stay vs. GMLOS, discharge by noon, forecast reliability, staffing coverage gaps, and day-of-week admission/discharge patterns.

### Downstream Perioperative, Emergency, Transport & Staffing Boards
- **Perioperative** *(Room Status, Case Management, Demand Analysis — Workspaces > Perioperative)*: Both **Room Status** and **Case Management** are a **labelled simulation replayed against the time of day**, sharing one clock. **Room Status** groups rooms into **Running over**, **In progress**, and **Open rooms**; **Case Management** opens on **In room** cases with phase filters **Not yet in room / In room / Out of room / All**. Cases with no recorded room times replay from their schedule and show **"Procedure not recorded"** on Room Status; **cancelled cases are never shown and never replayed**. **Demand Analysis** shows **Demand outlook**, **Volume forecast** (95% band), **Seasonal patterns** table, and **Growth by service** chart.
- **Emergency** *(Triage, Treatment, Resource Management, Patient Flow, Arrival, Acuity — Workspaces > Emergency)*: **Triage** opens on **"Waiting"** (*Waiting / In treatment / All*); **Treatment** opens on **"Needs action"** (*Needs action / No blocker / All*), both with durations in hours and minutes. **Resource Management** reconciles headline occupancy with care-area rows across **Rooms & Beds**, **Staffing**, and **Equipment**, showing **"—"** when no staffing plan is recorded, a **Capacity vs Demand** chart, and **Boarding (awaiting beds)**. **Arrival** and **Acuity** show diurnal arrival profiles and predicted acuity mix.
- **Transport & Staffing Office** *(Workspaces > Transport, Staffing)*: Transport queues put the next forward action verb first (**Dispatch**, **Start en route**, **Complete**) and place stopping outcomes behind **"Stop or escalate"**; **Transfers** explicitly labels its regional panel a **demonstration network**. **Staffing Office** places units at risk and open requests above the reference workforce roster and reads **"Unknown"** when shift requirements are absent.
- **Scenario Workbench & Predictive Planning** *(Study > Analytics)*: Test interactive capacity what-if scenarios in **Scenario Workbench** (simulated planning model) and review surge heuristics in **Predictive Planning**. **Home Hospital** and **Patient-Flow Arena** are off unless your hospital has turned them on.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Command Cockpit & wall display** *(Cockpit, including capacity, emergency, and flow drill-downs)* | Where is hospital capacity tightest right now, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo sparklines or scorecards). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Read the Executive Brief** *(Executive Brief — Study > Overview)* | What are the top house-wide throughput risks, drivers, and active recommendations for this shift? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Review & decide drafted operational actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Which proposed bed placements, barrier escalations, or surge plans are waiting for human approval? | Your staff sign-in (human web approval governance applies). Uses live hospital records. | `Walkthrough ready` |
| **Use Eddy for huddle prep & flow drafts** *(Eddy dock in the top bar)* | Can Eddy summarize cross-unit bottlenecks and draft a bed-placement or surge-plan recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `Off unless turned on` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Lead the Hospital Bed Meeting (Global Huddle)** *(Global Huddle — Workspaces > Capacity)* | Which units will be short of beds by 2 pm, and does predicted bed supply cover demand? | Your staff sign-in. Uses live hospital records (Home decant appears only if Hospital-at-Home is turned on). | `Walkthrough ready` |
| **Assign & balance bed placements** *(Bed Placement — Workspaces > Capacity)* | Which pending admissions match safe open beds by unit type, acuity, and isolation need? | Your staff sign-in. Uses live hospital records. Nothing is assigned automatically. | `Walkthrough ready` |
| **Monitor house-wide Bed Tracking** *(Bed Tracking — Workspaces > Capacity)* | Which beds are occupied, pending discharge, dirty, or blocked across all units? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Inspect cross-unit Patient Flow** *(Patient Flow 4D — Workspaces > Capacity)* | Where are patient cohorts accumulating between ED, PACU, telemetry, ICU, and discharge? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `Walkthrough ready` |
| **Check Unit & Service Huddle rollups** *(Unit Huddle and Service Huddle — Workspaces > Capacity)* | Which units or services still have uncomputed bed needs or unresolved discharge barriers ahead of the bed meeting? | Your staff sign-in. Uses live hospital records (Service Huddle includes an optional labeled synthetic lab readiness planning aid). | `Walkthrough ready` |
| **Review Discharge Priorities** *(Discharge Priorities — Workspaces > Capacity)* | Which patients across Priority 1–4 tiers can relieve tight units, and what barriers remain? | Your staff sign-in. Uses live hospital records. Estimated operational ranking, not a clinical assessment. | `Walkthrough ready` |
| **Review capacity, resource & stay-risk forecasts** *(Demand Forecast, Resource Planning, and Risk Assessment — Workspaces > Capacity)* | What is the 24-to-72-hour admission/discharge gap, and where will bed or staffing bottlenecks emerge? | Your staff sign-in. Uses live hospital records. Risk Assessment is an operational proxy, not a validated clinical readmission score. | `Walkthrough ready` |
| **Check house-wide ancillary waits** *(Ancillary Services — Workspaces > Capacity)* | Are imaging, lab, or pharmacy turnaround delays holding up bed releases? | Your staff sign-in. Uses live unit lists with simulated per-unit wait-time estimates. | `Walkthrough ready` |
| **Review historical capacity trends** *(RTDC Utilization, RTDC Performance, RTDC Resource Analytics, and RTDC Trends — Study > Analytics)* | How have occupancy, census, and discharge-before-noon trended over recent weeks? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check surgical suite activity** *(Room Status and Case Management — Workspaces > Perioperative)* | Which operating rooms are running over or finishing soon and feeding PACU/inpatient demand? | Your staff sign-in. Both boards are a **labelled simulation replayed against the time of day** on one shared clock; scheduled cases without recorded room times replay from the schedule and show "Procedure not recorded" on Room Status; cancelled cases are not shown. | `Walkthrough ready` |
| **Check surgical demand forecast** *(Demand Analysis — Workspaces > Perioperative)* | What surgical volume and seasonal patterns are projected over the upcoming schedule? | Your staff sign-in. Uses live surgical records (Seasonal patterns table + Growth by service chart). | `Walkthrough ready` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor ED waiting & disposition queues** *(Triage and Treatment — Workspaces > Emergency)* | Who is still waiting in triage, and which treatment patients need action (boarding, admit, transfer, discharge, or ancillary blocker)? | Your staff sign-in. Uses live hospital records (durations in hours and minutes; rehearsal environments label demo fields). | `Walkthrough ready` |
| **Monitor ED resources & patient flow** *(Resource Management and Patient Flow — Workspaces > Emergency)* | How are ED bays, staffing, and boarding loaded, and where are cohorts stalling across stages? | Your staff sign-in. Uses live hospital records (Resource Management shares one occupied count between headline and rows; Patient Flow includes simulated ambient signals). | `Walkthrough ready` |
| **Check near-term ED arrival & acuity forecasts** *(Arrival and Acuity — Workspaces > Emergency)* | Is an afternoon or evening arrival surge expected to raise inpatient bed demand? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Coordinate priority transport & transfers** *(Dispatch, Inpatient, Discharge, and Transfers — Workspaces > Transport)* | Are transport queues or inter-facility transfer requests slowing down bed turnover? | Your staff sign-in; creating requests needs the transport request permission and dispatching needs the transport dispatch permission. Forward action verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live records except Transfers, which explicitly labels its regional optimization panel as a demonstration network. | `Walkthrough ready` |
| **Verify staffed-bed capacity** *(Staffing Office — Workspaces > Staffing)* | Are any beds constrained by shift nursing staffing gaps, or are shift requirements not yet recorded? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are absent; gaps sit above the reference roster; rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track Virtual Ward decant capacity** *(Virtual Ward Command, Virtual Bed Board, and Referrals & Eligibility — Workspaces > Home Hospital)* | How many inpatient beds can be freed by moving eligible acute patients to Hospital-at-Home? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `Off unless turned on` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Model bed-capacity what-if scenarios** *(Scenario Workbench and Predictive Planning — Study > Analytics)* | What happens to boarding if we open flex beds or accelerate morning discharges? | Your staff sign-in. Uses simulated planning models and labeled surge heuristics. | `Walkthrough ready` |
| **Inspect patient-flow process maps** *(Patient-Flow Arena — Study > Analytics)* | Where do real patient journeys deviate from expected flow paths across departments? | Your staff sign-in. Uses de-identified process logs. Off unless your hospital has turned it on. | `Off unless turned on` |

---

## Methods & Operational Notes

House-wide capacity workflows use the IHI RTDC 4-step huddle cycle, the standard NEDOCS crowding score, flap-damped Cockpit alert rules, CMS length-of-stay benchmarks paired with an operational stay-risk proxy, and an institutional acuity-weighted nursing capacity heuristic. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
