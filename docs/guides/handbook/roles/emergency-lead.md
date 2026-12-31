# Emergency Lead Handbook

**Who this guide is for:** Emergency Department charge nurses, triage nurses, and emergency physicians.  
**Scope:** Staff desktop web application and ED charge wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Emergency Department leaders use Zephyrus to track live crowding (NEDOCS), triage acuity (ESI 1–5), active treatment bays, ED rooms and staffing capacity, inpatient boarding pressure, STAT imaging and laboratory dependencies, upcoming arrival and acuity forecasts, and — where your hospital has turned it on — direct Hospital-at-Home referrals for stable ED patients.

- **Clinical safety notice:** Triage and treatment boards never simulate patient names, vital signs, or diagnoses. Unrecorded triage acuity displays "No ESI recorded".
- **Durations:** Elapsed times past one minute show hours and minutes only (for example, *"16 hr 23 min"*, never seconds).
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft surge-plan or barrier proposals, which always wait for human approval in the Decision Queue.

---

## Walkthroughs by Area

### Cockpit, Executive Brief & Decision Queue
- **Cockpit ("Needs action now"):** Open **Cockpit** from the top bar. It opens with **Needs action now** (most serious first), showing each measure, value and target, and recorded owner (or **"Not recorded"**). Five rows appear first; **"Show N more"** reveals the rest. Select **Open emergency** (or another domain button) for detail, **Acknowledge** an open alert to take ownership, or **Draft** *(when Eddy is turned on)* to draft a surge or barrier proposal. On an **ED charge wall display**, **Needs action now** shows the same list with **no controls**.
- **Executive Brief & Decision Queue** *(Study > Overview)*: Read **Situation**, **Recommended plan**, and **Measured impact** on Executive Brief. In **Decision Queue** *(formerly Agent Inbox, also opened from **Waiting for a decision** on Cockpit)*, each item shows **risk in words**, **owner**, and **waiting time**; select **"Review and decide"** to view evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

### Emergency Operations, Predictions & Wait-Time Trends
- **ED Triage** *(Workspaces > Emergency)*: **Triage Queue** opens directly on **"Waiting"** (patients not yet with a provider), ordered by acuity (ESI) then longest wait (hours and minutes, never seconds past a minute). Use the counted filter buttons — **"Waiting"**, **"In treatment"**, and **"All"** — to switch views.
- **ED Treatment** *(Workspaces > Emergency)*: **Active Treatment Board** opens directly on **"Needs action"** — patients with a disposition set (boarding, admit decision, transfer, discharge ready) or a fresh imaging, laboratory, or medication blocker — with durations in hours and minutes. Use **"Needs action"**, **"No blocker"**, and **"All"** to switch views.
- **ED Resource Management** *(Workspaces > Emergency)*: Check **Capacity overview** (**Bed Occupancy**, **Available Beds**, **Nurse Coverage** — shows **"—"** with *"No staffing plan is recorded for this shift"* when missing, and covered staff are never flagged critical — and **Equipment In Use**). Headline occupancy and care-area rows share one occupied count. Below, inspect **Resource Inventory** (grouped into **Rooms & Beds**, **Staffing**, and **Equipment** with In Use, Available, Utilization, and Status badge) beside the **Capacity vs Demand** bar chart and **Boarding (awaiting beds)** count.
- **ED Patient Flow (4D)** *(Workspaces > Emergency)*: Watch where ED cohorts stall between arrival, triage, rooming, disposition, and inpatient admission (patient-level views require flow-lens access; ambient signals are simulated; conformance and care-pathway overlays are off unless turned on).
- **ED Predictions** *(Arrival, Acuity, Resource Optimization — Workspaces > Emergency)*: **Arrival** shows **Forecast roll-up** (next 12h / 24h, peak hour, last 60 min), **Diurnal Arrival Profile**, and **Hourly Forecast Board**; **Acuity** shows **Predicted acuity mix**, **Live department mix**, and 30-day calibration mix; **Resource Optimization** shows **Resource pressure**, an 8-hour **Hourly allocation plan** (nurses, providers, beds), and **Recommendations**.
- **ED Study Analytics** *(ED Wait Time, ED Resource Analytics — Study > Analytics)*: Review **Wait-time intervals**, **Wait Time Trend**, **Interval Distributions**, and **Wait Time by Acuity (ESI)** on ED Wait Time, and **Occupancy Over Time**, **Throughput** (arrivals vs. departures), and **Bed-Hours by Acuity** on ED Resource Analytics.

### Downstream Beds, Transport, STAT Ancillary & Improvement
- **Capacity** *(Bed Placement, Global Huddle, Bed Tracking — Workspaces > Capacity)*: Review longest-waiting ED bed requests and safe beds on **Bed Placement**, unit shortages by 2 pm on **Hospital Bed Meeting**, and unit-level clean/dirty beds on **Bed Tracking**.
- **Transport** *(Requests, EMS, Transfers — Workspaces > Transport)*: Active moves put the next forward action verb first (stopping outcomes behind **"Stop or escalate"**); **Transfers** labels its regional panel a **demonstration network**.
- **STAT Imaging, Labs, Blood Bank & Pharmacy** *(Workspaces > Radiology, Laboratory, Pharmacy)*: Ages, lags, and timers read in hours and minutes (for example, *"14 hr 22 min"*), filter labels read as plain words (**"STAT"**, **"ED"**, **"First dose"**, **"OR gate"**), and **Blood Bank Readiness** leads with **"Needs action"** above expandable **"Ready"** and **"No blood requirement"** lists.
- **Improvement & Live Signals** *(Bottlenecks and PDSA Cycles — Study > Improvement; Live Signals — Study > Analytics)*: Review bottleneck signals, live operational signals, and active ED PDSA cycles. **Home Hospital** referrals are off unless your hospital has turned them on.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Cockpit & wall display** *(Cockpit — including Emergency detail)* | What is our live NEDOCS crowding level, boarding pressure, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Read the shift Executive Brief** *(Executive Brief — Study > Overview)* | What house-wide pressures and recommendations are active for this shift? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Review & decide pending actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there pending surge or bed-placement recommendations needing ED leadership review? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Ask Eddy for an ED shift briefing or surge draft** *(Eddy dock in the top bar)* | Can Eddy summarize current ED bottlenecks or draft a surge-plan recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `Off unless turned on` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Bed Placement & Hospital Bed Meeting** *(Bed Placement and Global Huddle — Workspaces > Capacity)* | How long have ED boarders been waiting for a bed, what safe beds are available, and which units are short by 2 pm? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Check unit-level Bed Tracking** *(Bed Tracking — Workspaces > Capacity)* | Which individual inpatient beds are currently clean, dirty, or reserved? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Manage the ED Triage Board** *(Triage — Workspaces > Emergency)* | Who is still waiting to be seen (ordered by acuity then longest wait), and what is our current NEDOCS crowding band? | Your staff sign-in. Uses live hospital records (durations in hours and minutes; rehearsal mode labels any demo fields). Opens on "Waiting" with counted views for Waiting, In treatment, and All. | `Walkthrough ready` |
| **Track ED Treatment areas** *(Treatment — Workspaces > Emergency)* | Which active treatment patients need action (disposition set or fresh imaging/lab/medication blocker)? | Your staff sign-in. Uses live hospital records (durations in hours and minutes; rehearsal mode labels any demo fields). Opens on "Needs action" with counted views for Needs action, No blocker, and All. | `Walkthrough ready` |
| **Monitor ED Resource Management** *(Resource Management — Workspaces > Emergency)* | How are ED rooms, staffing, equipment, and boarding matched to current load? | Your staff sign-in. Uses live hospital records (headline and rows share one occupied count; Nurse Coverage reads "—" when no shift plan is recorded; rehearsal mode labels any demo fields). | `Walkthrough ready` |
| **Inspect ED Patient Flow** *(Patient Flow — Workspaces > Emergency)* | Where are ED patients stalling between arrival, triage, rooming, disposition, and admission? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `Walkthrough ready` |
| **Review ED arrival, acuity & resource forecasts** *(Arrival, Acuity, and Resource Optimization — Workspaces > Emergency)* | What arrival volume and acuity mix are expected over the next shift, and how should bays or staff flex? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Analyze ED wait-time & resource trends** *(ED Wait Time and ED Resource Analytics — Study > Analytics)* | How have door-to-provider, door-to-disposition, occupancy, and boarding hours trended over time? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request ED transport & monitor EMS / transfers** *(Requests, EMS, and Transfers — Workspaces > Transport)* | How do I call imaging or admission transport, or review inbound EMS and outgoing transfers? | Your staff sign-in; creating requests needs the transport request permission. Forward action verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live records except Transfers, which explicitly labels its regional optimization panel as a demonstration network. | `Walkthrough ready` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track STAT imaging & critical reads** *(Imaging Flow Board and Reads & Results — Workspaces > Radiology)* | Which ED imaging studies are approaching turnaround limits or waiting on radiologist reads? | Your staff sign-in; patient details need the ancillary patient detail permission and raising barriers needs the ancillary barriers permission. Uses live hospital records (durations in hours and minutes; plain-word filter labels like "STAT" and "ED"). | `Walkthrough ready` |
| **Track STAT labs & blood readiness** *(Laboratory Flow Board, Decision-Pending Results, and Blood Bank Readiness — Workspaces > Laboratory)* | Which ED specimens, pending results, or blood-product gates are delaying disposition? | Your staff sign-in (ancillary patient detail / barriers permissions for patient detail and barrier actions). Blood Bank leads with "Needs action"; durations read in hours and minutes with plain-word filter labels (morning lab readiness includes an optional labeled planning model). | `Walkthrough ready` |
| **Check ED medication flow** *(Medication Flow Board and Dispense & Delivery — Workspaces > Pharmacy)* | Are urgent first-dose or discharge medications backed up in pharmacy? | Your staff sign-in (ancillary patient detail permission for patient detail). Uses live records (durations in hours and minutes; plain-word labels like "STAT" and "First dose"; Dispense & Delivery includes an optional labeled stockout forecast). | `Walkthrough ready` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Screen stable ED patients for Hospital-at-Home** *(Referrals & Eligibility and Transitions of Care — Workspaces > Home Hospital)* | Which stable ESI 3–5 patients qualify for direct Virtual Ward admission instead of boarding? | Your staff sign-in. Uses live hospital records with CMS Acute Hospital Care at Home eligibility criteria. Off unless your hospital has turned it on. | `Off unless turned on` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ED bottlenecks & improvement cycles** *(Bottlenecks and PDSA Cycles — Study > Improvement; Live Signals — Study > Analytics)* | Where are structural ED throughput bottlenecks and how are active PDSA tests performing? | Your staff sign-in. Uses live hospital records (Bottlenecks labels demo panels in rehearsal mode). | `Walkthrough ready` |

---

## Methods & Operational Notes

Emergency workflows use the standard NEDOCS crowding scale (0–200 across six bands), the Emergency Severity Index (ESI 1–5), Surviving Sepsis Campaign quality-bundle monitoring, and CMS Acute Hospital Care at Home referral screening. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
