# Bed Manager Handbook

**Who this guide is for:** Bed managers, house supervisors, capacity leads, and operations leaders.  
**Scope:** Staff desktop web application and command-center wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Capacity (Bed Placement, Huddles, Discharge Priorities), Perioperative boards, Emergency Triage/Treatment, and Transport & Staffing Office** walkthroughs ready below *(screenshots held until remaining domains merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Bed managers, house supervisors, and capacity leads coordinate house-wide patient flow across the Emergency Department, inpatient units, perioperative recovery, and inter-facility transfers. You chair the daily **Global Huddle**, balance predicted bed supply against incoming demand, manage bed placements and red-stretch surge plans, and coordinate urgent transport escalations.

- **Command-center wall displays:** Wall screens show the same **Needs action now** list in larger type with **no controls**, running inside a dedicated signed-in display session.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft bed-placement, step-down cohort, transport, or surge-plan proposals — every proposal waits for human approval in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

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

## Ready Now: Capacity (Bed Placement, Huddles, and Discharge Priorities)

### Assigning Safe Beds in Bed Placement
1. Open **Bed Placement** under **Workspaces > Capacity**. The left panel lists **Waiting for a bed** with the longest waits first (showing source — Emergency department, Transfer in, Direct admission, or After surgery — wait time in hours and minutes, required unit type, acuity tier, isolation, and service).
2. Select a waiting patient to load **Safe beds** on the right. Up to four ranked safe beds appear first (the top match is labeled **"Best fit"** with its fit score, safety checks met or not met, and plain-language fit factors such as *Right unit type*, *Nursing capacity for this acuity*, *Unit has room*, and *Keeps isolation rooms free*).
3. Nothing is assigned automatically. Select **"Assign this bed"** on the bed you choose (picking a bed other than the top fit records an override), or select **"Show more of the N other safe beds"** to view additional options.
4. If no listed bed works, select **"None of these fit"**, enter an optional reason, and select **"Record"** — the patient remains in the waiting list. Expand **"N open beds ruled out"** at the bottom to see why other open beds did not qualify.

### Leading the Hospital Bed Meeting (Global Huddle)
1. Open **Global Huddle** under **Workspaces > Capacity** (titled **Hospital Bed Meeting**).
2. Review **System roll-up** (**Net Bed Need** and **Beds short across units** by 2 pm). Until units complete their Unit Huddle steps, incomplete units are called out rather than showing an all-clear.
3. If your hospital has Hospital-at-Home turned on, check **Home decant** for home-eligible patients and open virtual-ward slots.
4. Work down the **Unit bed need** table, which lists units **short of beds first** with open beds now, expected discharges, expected admissions, and bed need by 2 pm (*Short N*, *N spare*, *Balanced*, or *Not computed*).

### Checking Unit Huddles, Service Huddle & Discharge Priorities
- **Unit Huddle:** Confirm each unit completed **Step 1** (expected discharges by 2 pm), **Step 2** (expected admissions by 2 pm), and **"Step 3: Compute bed-need"**, and review open barriers (use **"Mark resolved"** when cleared).
- **Service Huddle:** Filter **Units and Departments** by unit or service to inspect active encounters and workload; treat any **Lab readiness forecast — planning aid (synthetic)** card as a planning estimate only.
- **Discharge Priorities:** Opens on the most urgent non-empty **Priority 1–4** tier (estimated from length of stay, open barriers, and acuity — not a clinical assessment) with Hospital/Service/Unit filters, clickable ancillary readiness checks, and links to discharge transport and staffing.

### Checking Downstream Perioperative, Emergency, Transport & Staffing Boards
- **Perioperative Room Status & Case Management** *(Workspaces > Perioperative)*: Both boards are a **labelled simulation replayed against the time of day**, sharing one clock. **Room Status** groups rooms into **Running over**, **In progress**, and **Open rooms**; **Case Management** opens on **In room** cases with phase filters **Not yet in room / In room / Out of room / All**. Cases with no recorded room times replay from their schedule and show **"Procedure not recorded"** on Room Status; **cancelled cases are never shown and never replayed**.
- **Emergency Triage & Treatment** *(Workspaces > Emergency)*: **Triage** opens on **"Waiting"** (with counted views for *Waiting*, *In treatment*, and *All*); **Treatment** opens on **"Needs action"** (patients with a disposition set or a fresh imaging, lab, or medication blocker, with counted views for *Needs action*, *No blocker*, and *All*).
- **Transport Dispatch, Queues & Transfers** *(Workspaces > Transport)*: Each request puts the next forward verb first (**Dispatch**, **Start en route**, **Complete**); stopping outcomes sit behind **"Stop or escalate"** and ask for a reason. **Transfers** clearly notes its regional optimization network is a **demonstration network** of seeded examples.
- **Staffing Office** *(Workspaces > Staffing)*: Units at risk and open gap-mitigation requests sit above the reference workforce roster; when shift requirements are not recorded, **Coverage**, **Units at risk**, and **Gap headcount** all read **"Unknown"**.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Command Cockpit & wall display** *(Cockpit, including capacity, emergency, and flow drill-downs)* | Where is hospital capacity tightest right now, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo sparklines or scorecards). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Read the Executive Brief** *(Executive Brief — Study > Overview)* | What are the top house-wide throughput risks, drivers, and active recommendations for this shift? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review & decide drafted operational actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Which proposed bed placements, barrier escalations, or surge plans are waiting for human approval? | Your staff sign-in (human web approval governance applies). Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Use Eddy for huddle prep & flow drafts** *(Eddy dock in the top bar)* | Can Eddy summarize cross-unit bottlenecks and draft a bed-placement or surge-plan recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Lead the Hospital Bed Meeting (Global Huddle)** *(Global Huddle — Workspaces > Capacity)* | Which units will be short of beds by 2 pm, and does predicted bed supply cover demand? | Your staff sign-in. Uses live hospital records (Home decant appears only if Hospital-at-Home is turned on). | `Walkthrough ready (screenshots held)` |
| **Assign & balance bed placements** *(Bed Placement — Workspaces > Capacity)* | Which pending admissions match safe open beds by unit type, acuity, and isolation need? | Your staff sign-in. Uses live hospital records. Nothing is assigned automatically. | `Walkthrough ready (screenshots held)` |
| **Monitor house-wide Bed Tracking** *(Bed Tracking — Workspaces > Capacity)* | Which beds are occupied, pending discharge, dirty, or blocked across all units? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Inspect cross-unit Patient Flow** *(Patient Flow 4D — Workspaces > Capacity)* | Where are patient cohorts accumulating between ED, PACU, telemetry, ICU, and discharge? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `screens pending redesign` |
| **Check Unit & Service Huddle rollups** *(Unit Huddle and Service Huddle — Workspaces > Capacity)* | Which units or services still have uncomputed bed needs or unresolved discharge barriers ahead of the bed meeting? | Your staff sign-in. Uses live hospital records (Service Huddle includes an optional labeled synthetic lab readiness planning aid). | `Walkthrough ready (screenshots held)` |
| **Review Discharge Priorities** *(Discharge Priorities — Workspaces > Capacity)* | Which patients across Priority 1–4 tiers can relieve tight units, and what barriers remain? | Your staff sign-in. Uses live hospital records. Estimated operational ranking, not a clinical assessment. | `Walkthrough ready (screenshots held)` |
| **Review capacity, resource & stay-risk forecasts** *(Demand Forecast, Resource Planning, and Risk Assessment — Workspaces > Capacity)* | What is the 24-to-72-hour admission/discharge gap, and where will bed or staffing bottlenecks emerge? | Your staff sign-in. Uses live hospital records. Risk Assessment is an operational proxy, not a validated clinical readmission score. | `screens pending redesign` |
| **Check house-wide ancillary waits** *(Ancillary Services — Workspaces > Capacity)* | Are imaging, lab, or pharmacy turnaround delays holding up bed releases? | Your staff sign-in. Uses live unit lists with simulated per-unit wait-time estimates. | `screens pending redesign` |
| **Review historical capacity trends** *(RTDC Utilization, RTDC Performance, RTDC Resource Analytics, and RTDC Trends — Study > Analytics)* | How have occupancy, census, and discharge-before-noon trended over recent weeks? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check surgical suite activity** *(Room Status and Case Management — Workspaces > Perioperative)* | Which operating rooms are running over or finishing soon and feeding PACU/inpatient demand? | Your staff sign-in. Both boards are a **labelled simulation replayed against the time of day** on one shared clock; scheduled cases without recorded room times replay from the schedule and show "Procedure not recorded" on Room Status; cancelled cases are not shown. | `Walkthrough ready (screenshots held)` |
| **Check surgical demand forecast** *(Demand Analysis — Workspaces > Perioperative)* | What surgical volume is projected over the upcoming schedule? | Your staff sign-in. Uses live surgical records. | `screens pending redesign` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor ED waiting & disposition queues** *(Triage and Treatment — Workspaces > Emergency)* | Who is still waiting in triage, and which treatment patients need action (boarding, admit, transfer, discharge, or ancillary blocker)? | Your staff sign-in. Uses live hospital records (rehearsal environments label demo fields). | `Walkthrough ready (screenshots held)` |
| **Monitor ED resources & patient flow** *(Resource Management and Patient Flow — Workspaces > Emergency)* | How are ED bays loaded and where are cohorts stalling across stages? | Your staff sign-in. Uses live hospital records (Patient Flow includes simulated ambient signals). | `screens pending redesign` |
| **Check near-term ED arrival & acuity forecasts** *(Arrival and Acuity — Workspaces > Emergency)* | Is an afternoon or evening arrival surge expected to raise inpatient bed demand? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Coordinate priority transport & transfers** *(Dispatch, Inpatient, Discharge, and Transfers — Workspaces > Transport)* | Are transport queues or inter-facility transfer requests slowing down bed turnover? | Your staff sign-in; creating requests needs the transport request permission and dispatching needs the transport dispatch permission. Forward action verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live records except Transfers, which explicitly labels its regional optimization panel as a demonstration network. | `Walkthrough ready (screenshots held)` |
| **Verify staffed-bed capacity** *(Staffing Office — Workspaces > Staffing)* | Are any beds constrained by shift nursing staffing gaps, or are shift requirements not yet recorded? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are absent; gaps sit above the reference roster; rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready (screenshots held)` |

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
