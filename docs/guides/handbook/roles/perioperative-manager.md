# Perioperative Manager Handbook

**Who this guide is for:** Perioperative managers, operating room board runners, and operating room nurses.  
**Scope:** Staff desktop web application and surgical suite wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Perioperative leaders and OR nursing coordinators use Zephyrus to run operating room status, manage block schedules and surgical cases, review utilization and resource forecasts, analyze room-running and turnover trends, and coordinate pre-op blood readiness, patient transport, and downstream inpatient beds.

- **Durations:** Elapsed times past one minute show hours and minutes only (for example, *"16 hr 23 min"*, never seconds).
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy summarizes OR delays or turnover outliers and drafts barrier or transport proposals for human approval in the Decision Queue.

---

## Walkthroughs by Area

### Cockpit, Executive Brief & Decision Queue
- **Cockpit ("Needs action now"):** Open **Cockpit** from the top bar. It opens with **Needs action now** (most serious first), showing each measure, value and target, and recorded owner (or **"Not recorded"**). Five rows appear first; **"Show N more"** reveals the rest. Select **Open perioperative** (or another domain button) for detail, **Acknowledge** on an open alert to take ownership, or **Draft** *(when Eddy is turned on)* to draft a proposal. On a **surgical suite wall display**, **Needs action now** shows the same list with **no controls**.
- **Executive Brief & Decision Queue** *(Study > Overview)*: Read **Situation**, **Recommended plan**, and **Measured impact** on Executive Brief. In **Decision Queue** *(formerly Agent Inbox, also opened from **Waiting for a decision** on Cockpit)*, each item displays **risk in words**, **owner**, and **waiting time**; select **"Review and decide"** to view the evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

### Perioperative Operations (Room Status, Case Management, Block Schedule)
> **Important note on timing:** Both **Room Status** and **Case Management** are a **labelled simulation replayed against the time of day**. They read one shared clock from the seeded operating day so both boards always agree on which rooms are in use, each case's phase, and any overrun. When a scheduled case has no recorded room times yet, both boards replay it from its scheduled start time and duration, and **Room Status** shows **"Procedure not recorded"** for that case. **Cancelled cases are not shown on either board and are never replayed from their schedule.**

- **Room Status** *(Workspaces > Perioperative)*: Filter by **Room status** (*All statuses*, *In progress*, *Running over*, *Turnover*, *Open*) or select **Refresh**. Check **Rooms now** (*In use*, *Running over*, *In turnover*, *Open*), then work top down through **Running over**, **In progress** (suite name, procedure or **"Procedure not recorded"**, surgeon, progress bar with elapsed/scheduled durations in hours and minutes, and **next case**), and **Open rooms** (idle rooms grouped into one **"No later case today"** line). Use **Surgical deep dives** in the header for retrospective trends.
- **Case Management** *(Workspaces > Perioperative)*: Shares the same simulated time-of-day clock as Room Status. **Cases today** opens directly on **"In room"** cases when rooms are active, with counted phase filters **"Not yet in room"**, **"In room"**, **"Out of room"**, and **"All"**.
- **Block Schedule** *(Workspaces > Perioperative)*: Check **Block time** tiles (*Total blocks*, *Utilization*, *Below 70% used*, *90% or more used* — counting recorded utilization rather than releases or requests), review **"Blocks to review"** (holders with days below 70% used, worst first), and scan the **Block calendar** (consistent holder named once per room; future days read **"Upcoming"** and missing historical days read **"Not recorded"**).

### Perioperative Forecasts & Surgical Study Analytics
- **Utilization Forecast** *(Workspaces > Perioperative)*: Choose a forecast horizon (*Next Month*, *Next Quarter*, *Next Year*). Review **Predicted Utilization** (pts vs. last recorded month), **Prediction Range** (the forecast's 95% interval — a wider range means a less certain forecast; no single confidence score is shown), **Projected Case Volume**, and **Bottleneck Risk**, plus the **Utilization forecast** chart, **Prediction intervals** table (*Period*, *Forecast*, *95% interval*), and **Contributing factors** chart.
- **Demand Analysis** *(Workspaces > Perioperative)*: Review **Demand outlook** (*Predicted Volume*, *Growth Rate*, *Seasonality*, *Model Accuracy*), **Volume forecast** chart (95% band), **Seasonal patterns** table (*Month*, *Cases*, *Share of peak month*), and **Growth by service** bar chart.
- **OR Resource Planning** *(Workspaces > Perioperative)*: Review **Resource outlook** (*Required Staff (estimate)*, *Required Rooms*, *Projected Room Utilization*, *Required OR-Hours* — displays **"—"** with *"No case history recorded"* when history is absent), **Resource requirements** realized vs. projected OR-hours chart, **Room capacity outlook** table (*Month*, *Required rooms*, *Rooms with recorded cases*, *Difference*), and **Projected staff & rooms** bar chart.
- **Surgical Study Analytics** *(Block Utilization, OR Utilization, Primetime Utilization, Room Running, Turnover Times — Study > Analytics)*: All perioperative charts inherit the active light/dark theme with readable 12px minimum text. **OR Utilization** opens on a flattened **OR Utilization Overview** panel (efficiency, opportunity, utilization trends on a 0–100 scale, specialty distribution, and **Room Utilization** showing one bar per room over a 10-hour core day, highest first). Use the view tabs on Block Utilization, Primetime Utilization, Room Running, and Turnover Times to compare by service, location, day of week, hour, or trend.

### Capacity, Transport, Ancillary & Improvement Links
- **Capacity** *(Global Huddle, Service Huddle, Bed Tracking — Workspaces > Capacity)*: Check **Unit bed need** on Hospital Bed Meeting (units short by 2 pm first), surgical service encounters on Service Huddle, and unit bed readiness on Bed Tracking.
- **Transport & Staffing Office** *(Workspaces > Transport, Staffing)*: Transport moves show the next forward action verb first (stopping outcomes behind **"Stop or escalate"**); Staffing Office places gaps and open requests above the reference roster and reads **"Unknown"** when current-shift requirements are absent.
- **Blood Bank, Labs & IR Suite** *(Workspaces > Laboratory; Study > Analytics)*: **Blood Bank Readiness** leads with **"Needs action"** above expandable **"Ready"** and **"No blood requirement"** lists, with hours/minutes countdowns and plain-word labels (**"OR gate"**, **"STAT"**). **IR Suite Utilization** *(Study > Analytics)* reports declared IR room utilization, first-case on-time starts, median turnover, and imaging-specific gates.
- **Improvement** *(Bottlenecks, Root Cause, PDSA Cycles — Study > Improvement)*: Review bottleneck signals, inspect root-cause items, and manage PDSA improvement cycles.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Cockpit & wall display** *(Cockpit — including Perioperative detail)* | How is the OR suite tracking against today's targets, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Read the shift Executive Brief** *(Executive Brief — Study > Overview)* | What are the top hospital-wide risks and drivers affecting surgical flow today? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Review & decide pending actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there perioperative recommendations or cross-department flow drafts waiting for approval? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Ask Eddy for an OR summary or draft** *(Eddy dock in the top bar)* | Can Eddy summarize today's room delays, turnover outliers, or PACU bed holds? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `Off unless turned on` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Hospital Bed Meeting & Service Huddle** *(Global Huddle and Service Huddle — Workspaces > Capacity)* | Which receiving units are short of beds by 2 pm, and how are surgical service discharges progressing? | Your staff sign-in. Uses live hospital records (Service Huddle includes an optional labeled synthetic lab readiness planning aid). | `Walkthrough ready` |
| **Check unit bed availability** *(Bed Tracking — Workspaces > Capacity)* | Which individual inpatient or ICU beds are currently clean or pending turnover? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the OR Room Status board** *(Room Status — Workspaces > Perioperative)* | Which operating rooms are running over, in progress, in turnover, or open right now, and what is the next case? | Your staff sign-in. **Labelled simulation replayed against the time of day** (shares one clock with Case Management); scheduled cases with no recorded room times replay from the schedule and display "Procedure not recorded"; cancelled cases are not shown. | `Walkthrough ready` |
| **Review the surgical Block Schedule** *(Block Schedule — Workspaces > Perioperative)* | Which block holders have days below 70% used, and how are upcoming blocks allocated by room? | Your staff sign-in. Uses live hospital records (future blocks read "Upcoming"; unrecorded historical blocks read "Not recorded"). | `Walkthrough ready` |
| **Track & manage surgical cases** *(Case Management — Workspaces > Perioperative)* | Which cases are Not yet in room, In room, or Out of room today? | Your staff sign-in; editing cases needs the operating room case editing permission. **Labelled simulation replayed against the time of day** on the same shared clock as Room Status; cases without recorded room times replay from their schedule; cancelled cases are not shown. | `Walkthrough ready` |
| **Review OR Utilization Forecast** *(Utilization Forecast — Workspaces > Perioperative)* | What OR utilization, 95% prediction range, case volume, and bottleneck risk are projected? | Your staff sign-in. Uses live hospital records (shows the 95% Prediction Range instead of a confidence score, plus the Prediction intervals table). | `Walkthrough ready` |
| **Review OR Demand Analysis & OR Resource Planning** *(Demand Analysis and OR Resource Planning — Workspaces > Perioperative)* | What seasonal demand, required rooms, estimated staff, and OR-hours are projected? | Your staff sign-in. Uses live hospital records (Seasonal patterns and Room capacity outlook tables replace empty charts). | `Walkthrough ready` |
| **Review block, OR & prime-time utilization** *(Block Utilization, OR Utilization, and Primetime Utilization — Study > Analytics)* | Which surgical services and rooms under- or over-utilize allocated block and core-day hours? | Your staff sign-in. Uses live hospital records (themed charts readable in light and dark mode). | `Walkthrough ready` |
| **Analyze room-running & turnover times** *(Room Running and Turnover Times — Study > Analytics)* | What are our median versus mean room turnover times and late room-running patterns? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request pre-op & post-op patient transport** *(Requests and Inpatient — Workspaces > Transport)* | How do we bring patients to pre-op holding or move PACU patients to inpatient units? | Your staff sign-in; creating requests needs the transport request permission. Uses live hospital records (next forward step first; stopping outcomes behind "Stop or escalate"). | `Walkthrough ready` |
| **Check perioperative staffing coverage** *(Staffing Office — Workspaces > Staffing)* | Are OR and PACU nursing and technologist shift slots covered? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are absent; gaps sit above the reference roster; rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Confirm Blood Bank & pre-op lab readiness** *(Blood Bank Readiness and Decision-Pending Results — Workspaces > Laboratory)* | Which surgical cases need blood action before start, and are pre-op lab results ready? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Blood Bank leads with "Needs action" above expandable "Ready" and "No blood requirement" groups; durations read in hours and minutes with plain-word labels like "OR gate" and "STAT" (morning lab readiness includes an optional labeled planning model). | `Walkthrough ready` |
| **Review Interventional Radiology utilization** *(IR Suite Utilization — Study > Analytics)* | How is Interventional Radiology suite demand interacting with procedural scheduling? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track surgical throughput improvement cycles** *(PDSA Cycles, Bottlenecks, and Root Cause — Study > Improvement)* | How do we measure a turnover-reduction or on-time-start improvement cycle? | Your staff sign-in. Uses live hospital records (Bottlenecks and Root Cause label demo examples in rehearsal mode). | `Walkthrough ready` |

---

## Methods & Operational Notes

Perioperative utilization, prime-time, and turnover metrics follow AACD procedural time definitions (reporting both median and mean turnover times alongside an internal per-OR-day capacity heuristic) and AABB blood-readiness monitoring. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
