# Perioperative Manager Handbook

**Who this guide is for:** Perioperative managers, operating room board runners, and operating room nurses.  
**Scope:** Staff desktop web application and surgical suite wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Capacity Huddles, Perioperative (Room Status, Case Management, Block Schedule, Utilization Forecast), Transport & Staffing Office, and Blood Bank / Lab** walkthroughs ready below *(screenshots held until remaining domains merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Perioperative leaders and OR nursing coordinators use Zephyrus to run live operating room status, manage block schedules and add-on cases, track first-case on-time starts and room turnovers, forecast surgical demand and staffing, and coordinate downstream PACU-to-inpatient bed availability with Capacity Operations.

- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy summarizes OR delays or turnover outliers and drafts barrier or transport proposals for human approval in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of measures outside their target band (most serious first).
2. Each row shows the **measure**, its **value and target**, and the **recorded owner** (or **"Not recorded"**). Five rows appear first; select **"Show N more"** to reveal the rest.
3. Take the next step directly from the row:
   - Select **Open perioperative** (or another domain button) to jump into that area's detail.
   - Select **Acknowledge** on an open alert to take ownership of it.
   - Select **Draft** *(when Eddy is turned on)* to open a pre-filled proposal for review.
4. On a **surgical suite wall display**, **Needs action now** shows the same ranked list with **no controls**.

### Deciding Items in the Decision Queue
1. Check **Waiting for a decision** beside **Needs action now** on the Cockpit to open the queue, or open **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each item displays **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to view the evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

---

## Ready Now: Perioperative (Room Status, Case Management, Block Schedule, and Utilization Forecast)

> **Important note on timing:** Both **Room Status** and **Case Management** are a **labelled simulation replayed against the time of day**. They read one shared clock from the seeded operating day so both boards always agree on which rooms are in use, each case's phase, and any overrun. When a scheduled case has no recorded room times yet, both boards replay it from its scheduled start time and duration, and **Room Status** shows **"Procedure not recorded"** for that case. **Cancelled cases are not shown on either board and are never replayed from their schedule.**

### Running Room Status
1. Open **Room Status** under **Workspaces > Perioperative**. Use the **Room status** selector (*All statuses*, *In progress*, *Running over*, *Turnover*, *Open*) to focus the list, or select **Refresh** to pull the latest snapshot.
2. Check **Rooms now** for counts of rooms *In use*, *Running over* (more than 15% past scheduled duration), *In turnover* (next case due within 45 min), and *Open*.
3. Scan rooms in priority order:
   - **Running over** first, then **In progress**: each row shows the suite name, procedure (or **"Procedure not recorded"**), surgeon, progress bar with elapsed and scheduled durations (in hours and minutes, never seconds past a minute), and the **next case** queued in that room.
   - **Open rooms** last: rooms in turnover or waiting for a later case appear first, and rooms with no more cases are grouped into a single **"No later case today"** line.
4. Use **Surgical deep dives** in the header when you want retrospective OR utilization trends.

### Tracking Cases in Case Management
1. Open **Case Management** under **Workspaces > Perioperative** (shares the same simulated time-of-day clock as Room Status).
2. **Cases today** opens directly on **"In room"** cases when rooms are active. Use the counted phase buttons — **"Not yet in room"**, **"In room"**, **"Out of room"**, and **"All"** — to switch views.

### Reviewing Block Schedule
1. Open **Block Schedule** under **Workspaces > Perioperative**.
2. Check **Block time** summary tiles (*Total blocks*, *Utilization*, *Below 70% used*, *90% or more used* — these count recorded utilization rather than block releases or requests).
3. Start with **"Blocks to review"**, which ranks block holders with recorded days below 70% used (most low days first).
4. Scroll to the **Block calendar**, where each room with a single consistent holder names that holder once on the row; future days read **"Upcoming"** and missing historical days read **"Not recorded"**.

### Reading OR Utilization Forecast
1. Open **Utilization Forecast** under **Workspaces > Perioperative** and choose your forecast horizon.
2. Check **Predicted Utilization** (with change stated in percentage points against the last recorded month), **Prediction Range** (the forecast's 95% interval — a wider range means a less certain forecast; no single confidence score is shown), **Projected Case Volume**, and **Bottleneck Risk** (derived from predicted utilization and its trend).

### Checking Pre-Op Blood Bank, Labs & Patient Transport
- **Blood Bank Readiness** *(Workspaces > Laboratory)*: With no gate-state filter set, leads with **"Needs action"** (cases blocked on blood products, active MTP, or unknown required readiness), followed by expandable **"Ready"** and **"No blood requirement"** lists; countdowns read in hours and minutes (for example, *"2 hr 15 min to start"*), and filter labels read plainly (such as **"OR gate"** and **"STAT"**).
- **Transport Requests & Staffing Office** *(Workspaces > Transport, Staffing)*: Transport moves show the next forward action verb first (stopping outcomes sit behind **"Stop or escalate"**); Staffing Office places gaps and open requests above the reference roster and reads **"Unknown"** when current-shift requirements are not recorded.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Cockpit & wall display** *(Cockpit — including Perioperative detail)* | How is the OR suite tracking against today's targets, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Read the shift Executive Brief** *(Executive Brief — Study > Overview)* | What are the top hospital-wide risks and drivers affecting surgical flow today? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review & decide pending actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there perioperative recommendations or cross-department flow drafts waiting for approval? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Ask Eddy for an OR summary or draft** *(Eddy dock in the top bar)* | Can Eddy summarize today's room delays, turnover outliers, or PACU bed holds? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Hospital Bed Meeting & Service Huddle** *(Global Huddle and Service Huddle — Workspaces > Capacity)* | Which receiving units are short of beds by 2 pm, and how are surgical service discharges progressing? | Your staff sign-in. Uses live hospital records (Service Huddle includes an optional labeled synthetic lab readiness planning aid). | `Walkthrough ready (screenshots held)` |
| **Check unit bed availability** *(Bed Tracking — Workspaces > Capacity)* | Which individual inpatient or ICU beds are currently clean or pending turnover? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the OR Room Status board** *(Room Status — Workspaces > Perioperative)* | Which operating rooms are running over, in progress, in turnover, or open right now, and what is the next case? | Your staff sign-in. **Labelled simulation replayed against the time of day** (shares one clock with Case Management); scheduled cases with no recorded room times replay from the schedule and display "Procedure not recorded"; cancelled cases are not shown. | `Walkthrough ready (screenshots held)` |
| **Review the surgical Block Schedule** *(Block Schedule — Workspaces > Perioperative)* | Which block holders have days below 70% used, and how are upcoming blocks allocated by room? | Your staff sign-in. Uses live hospital records (future blocks read "Upcoming"; unrecorded historical blocks read "Not recorded"). | `Walkthrough ready (screenshots held)` |
| **Track & manage surgical cases** *(Case Management — Workspaces > Perioperative)* | Which cases are Not yet in room, In room, or Out of room today? | Your staff sign-in; editing cases needs the operating room case editing permission. **Labelled simulation replayed against the time of day** on the same shared clock as Room Status; cases without recorded room times replay from their schedule; cancelled cases are not shown. | `Walkthrough ready (screenshots held)` |
| **Review OR Utilization Forecast** *(Utilization Forecast — Workspaces > Perioperative)* | What OR utilization, 95% prediction range, case volume, and bottleneck risk are projected? | Your staff sign-in. Uses live hospital records (shows the 95% Prediction Range instead of a confidence score). | `Walkthrough ready (screenshots held)` |
| **Review OR Demand Analysis & OR Resource Planning** *(Demand Analysis and OR Resource Planning — Workspaces > Perioperative)* | What surgical demand and staffing/resource needs are projected over the coming window? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review block, OR & prime-time utilization** *(Block Utilization, OR Utilization, and Primetime Utilization — Study > Analytics)* | Which surgical services consistently under- or over-utilize allocated block and prime-time hours? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Analyze room-running & turnover times** *(Room Running and Turnover Times — Study > Analytics)* | What are our median versus mean room turnover times and late room-running patterns? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request pre-op & post-op patient transport** *(Requests and Inpatient — Workspaces > Transport)* | How do we bring patients to pre-op holding or move PACU patients to inpatient units? | Your staff sign-in; creating requests needs the transport request permission. Uses live hospital records (next forward step first; stopping outcomes behind "Stop or escalate"). | `Walkthrough ready (screenshots held)` |
| **Check perioperative staffing coverage** *(Staffing Office — Workspaces > Staffing)* | Are OR and PACU nursing and technologist shift slots covered? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are absent; gaps sit above the reference roster; rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready (screenshots held)` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Confirm Blood Bank & pre-op lab readiness** *(Blood Bank Readiness and Decision-Pending Results — Workspaces > Laboratory)* | Which surgical cases need blood action before start, and are pre-op lab results ready? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Blood Bank leads with "Needs action" above expandable "Ready" and "No blood requirement" groups; durations read in hours and minutes with plain-word labels like "OR gate" and "STAT" (morning lab readiness includes an optional labeled planning model). | `Walkthrough ready (screenshots held)` |
| **Review Interventional Radiology utilization** *(IR Suite Utilization — Study > Analytics)* | How is Interventional Radiology suite demand interacting with procedural scheduling? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track surgical throughput improvement cycles** *(PDSA Cycles, Bottlenecks, and Root Cause — Study > Improvement)* | How do we measure a turnover-reduction or on-time-start improvement cycle? | Your staff sign-in. Uses live hospital records (Bottlenecks and Root Cause label demo examples in rehearsal mode). | `screens pending redesign` |

---

## Methods & Operational Notes

Perioperative utilization, prime-time, and turnover metrics follow AACD procedural time definitions (reporting both median and mean turnover times alongside an internal per-OR-day capacity heuristic) and AABB blood-readiness monitoring. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
