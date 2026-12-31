# Emergency Lead Handbook

**Who this guide is for:** Emergency Department charge nurses, triage nurses, and emergency physicians.  
**Scope:** Staff desktop web application and ED charge wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Capacity (Bed Placement & Global Huddle), Emergency (Triage & Treatment), Transport, and Ancillary boards** walkthroughs ready below *(screenshots held until remaining domains merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Emergency Department leaders use Zephyrus to track live crowding (NEDOCS), triage acuity (ESI 1–5), active treatment bays, inpatient boarding pressure, STAT imaging and laboratory dependencies, upcoming arrival and acuity forecasts, and — where your hospital has turned it on — direct Hospital-at-Home referrals for stable ED patients.

- **Clinical safety notice:** Triage and treatment boards never simulate patient names, vital signs, or diagnoses. Unrecorded triage acuity displays "No ESI recorded".
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft surge-plan or barrier proposals, which always wait for human approval in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of measures outside their target band (most serious first).
2. Each row shows the **measure**, its **value and target**, and the **recorded owner** (or **"Not recorded"**). Five rows appear first; select **"Show N more"** to reveal the rest.
3. Act from the row:
   - Select **Open emergency** (or another domain button) to inspect the underlying crowding or boarding detail.
   - Select **Acknowledge** on an open alert to take ownership of it.
   - Select **Draft** *(when Eddy is turned on)* to draft a surge or barrier proposal for human review.
4. On an **ED charge wall display**, **Needs action now** shows the same ranked list with **no controls**.

### Deciding Items in the Decision Queue
1. Use **Waiting for a decision** beside **Needs action now** on the Cockpit to open the queue, or go to **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each waiting item shows **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to view the supporting evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

---

## Ready Now: Emergency (Triage and Treatment)

### Working the ED Triage Board
1. Open **Triage** under **Workspaces > Emergency**.
2. The **Triage Queue** opens directly on **"Waiting"** (patients not yet with a provider), ordered by acuity (ESI) and then longest wait time (shown in hours and minutes, never seconds past a minute — for example, *"16 hr 23 min"*).
3. Use the counted filter buttons at the top of the queue — **"Waiting"**, **"In treatment"**, and **"All"** — to check patients already with a provider or the full department list.

### Working the ED Treatment Board
1. Open **Treatment** under **Workspaces > Emergency**.
2. The **Active Treatment Board** opens directly on **"Needs action"** — patients who already have a disposition set (boarding, admit decision, transfer, or discharge ready) or who have a fresh imaging, laboratory, or medication readiness blocker.
3. Use the counted filter buttons — **"Needs action"**, **"No blocker"**, and **"All"** — to check everyone else in treatment with one click.

### Coordinating Downstream Beds, Transport & STAT Ancillary
- **Bed Placement & Global Huddle** *(Workspaces > Capacity)*: Review longest-waiting ED bed requests, ranked safe beds, and which inpatient units are short of beds by 2 pm.
- **Transport Requests, EMS & Transfers** *(Workspaces > Transport)*: Active moves show the next forward action verb first (stopping outcomes sit behind **"Stop or escalate"**); **Transfers** clearly labels its regional optimization network as a demonstration network of seeded examples.
- **STAT Imaging, Labs, Blood Bank & Pharmacy** *(Workspaces > Radiology, Laboratory, Pharmacy)*: All ages, lags, and timers display in hours and minutes (for example, *"14 hr 22 min"*), filter labels read as plain words (**"STAT"**, **"ED"**, **"First dose"**, **"OR gate"**), and **Blood Bank Readiness** leads with **"Needs action"** cases before expandable **"Ready"** and **"No blood requirement"** lists.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Cockpit & wall display** *(Cockpit — including Emergency detail)* | What is our live NEDOCS crowding level, boarding pressure, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Read the shift Executive Brief** *(Executive Brief — Study > Overview)* | What house-wide pressures and recommendations are active for this shift? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review & decide pending actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there pending surge or bed-placement recommendations needing ED leadership review? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Ask Eddy for an ED shift briefing or surge draft** *(Eddy dock in the top bar)* | Can Eddy summarize current ED bottlenecks or draft a surge-plan recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Bed Placement & Hospital Bed Meeting** *(Bed Placement and Global Huddle — Workspaces > Capacity)* | How long have ED boarders been waiting for a bed, what safe beds are available, and which units are short by 2 pm? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Check unit-level Bed Tracking** *(Bed Tracking — Workspaces > Capacity)* | Which individual inpatient beds are currently clean, dirty, or reserved? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Manage the ED Triage Board** *(Triage — Workspaces > Emergency)* | Who is still waiting to be seen (ordered by acuity then longest wait), and what is our current NEDOCS crowding band? | Your staff sign-in. Uses live hospital records (in rehearsal mode, unrecorded operational fields carry a clear demo notice). Opens on "Waiting" with counted views for Waiting, In treatment, and All. | `Walkthrough ready (screenshots held)` |
| **Track ED Treatment areas** *(Treatment — Workspaces > Emergency)* | Which active treatment patients need action (disposition set or fresh imaging/lab/medication blocker)? | Your staff sign-in. Uses live hospital records (rehearsal mode labels any demo fields). Opens on "Needs action" with counted views for Needs action, No blocker, and All. | `Walkthrough ready (screenshots held)` |
| **Monitor ED Resource Management** *(Resource Management — Workspaces > Emergency)* | How are ED bays, trauma rooms, and staffing aligned to current patient load? | Your staff sign-in. Uses live hospital records (rehearsal mode labels any demo fields). | `screens pending redesign` |
| **Inspect ED Patient Flow** *(Patient Flow — Workspaces > Emergency)* | Where are ED patients stalling between arrival, triage, rooming, disposition, and admission? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `screens pending redesign` |
| **Review ED arrival, acuity & resource forecasts** *(Arrival, Acuity, and Resource Optimization — Workspaces > Emergency)* | What arrival volume and acuity mix are expected over the next shift, and how should bays or staff flex? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Analyze ED wait-time & resource trends** *(ED Wait Time and ED Resource Analytics — Study > Analytics)* | How have door-to-provider, door-to-disposition, and boarding hours trended over time? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request ED transport & monitor EMS / transfers** *(Requests, EMS, and Transfers — Workspaces > Transport)* | How do I call imaging or admission transport, or review inbound EMS and outgoing transfers? | Your staff sign-in; creating requests needs the transport request permission. Forward action verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live records except Transfers, which explicitly labels its regional optimization panel as a demonstration network. | `Walkthrough ready (screenshots held)` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track STAT imaging & critical reads** *(Imaging Flow Board and Reads & Results — Workspaces > Radiology)* | Which ED imaging studies are approaching turnaround limits or waiting on radiologist reads? | Your staff sign-in; patient details need the ancillary patient detail permission and raising barriers needs the ancillary barriers permission. Uses live hospital records (durations in hours and minutes; plain-word filter labels like "STAT" and "ED"). | `Walkthrough ready (screenshots held)` |
| **Track STAT labs & blood readiness** *(Laboratory Flow Board, Decision-Pending Results, and Blood Bank Readiness — Workspaces > Laboratory)* | Which ED specimens, pending results, or blood-product gates are delaying disposition? | Your staff sign-in (ancillary patient detail / barriers permissions for patient detail and barrier actions). Blood Bank leads with "Needs action"; durations read in hours and minutes with plain-word filter labels (morning lab readiness includes an optional labeled planning model). | `Walkthrough ready (screenshots held)` |
| **Check ED medication flow** *(Medication Flow Board and Dispense & Delivery — Workspaces > Pharmacy)* | Are urgent first-dose or discharge medications backed up in pharmacy? | Your staff sign-in (ancillary patient detail permission for patient detail). Uses live records (durations in hours and minutes; plain-word labels like "STAT" and "First dose"; Dispense & Delivery includes an optional labeled stockout forecast). | `Walkthrough ready (screenshots held)` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Screen stable ED patients for Hospital-at-Home** *(Referrals & Eligibility and Transitions of Care — Workspaces > Home Hospital)* | Which stable ESI 3–5 patients qualify for direct Virtual Ward admission instead of boarding? | Your staff sign-in. Uses live hospital records with CMS Acute Hospital Care at Home eligibility criteria. Off unless your hospital has turned it on. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ED bottlenecks & improvement cycles** *(Bottlenecks and PDSA Cycles — Study > Improvement; Live Signals — Study > Analytics)* | Where are structural ED throughput bottlenecks and how are active PDSA tests performing? | Your staff sign-in. Uses live hospital records (Bottlenecks labels demo panels in rehearsal mode). | `screens pending redesign` |

---

## Methods & Operational Notes

Emergency workflows use the standard NEDOCS crowding scale (0–200 across six bands), the Emergency Severity Index (ESI 1–5), Surviving Sepsis Campaign quality-bundle monitoring, and CMS Acute Hospital Care at Home referral screening. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
