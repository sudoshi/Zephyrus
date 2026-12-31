# Charge Nurse Handbook

**Who this guide is for:** Charge nurses, bedside nurses, hospitalists, intensivists, case managers, and discharge coordinators.  
**Scope:** Staff desktop web application and unit wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Capacity Huddles / Discharge Priorities, Transport & Staffing Office, and Ancillary boards** walkthroughs ready below *(screenshots held until remaining domains merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Unit clinical leaders and inpatient care teams use Zephyrus to run unit and service discharge huddles, track bed readiness, clear discharge barriers, request patient transport, follow ancillary turnaround delays, and — where your hospital has turned them on — join Virtual Rounds, refer stable patients to Hospital-at-Home, and answer patient messages.

- **Clinical boundary:** Operational boards support flow and coordination; they never replace the clinical chart in your EHR. Unrecorded patient fields read "Not recorded" (in rehearsal environments, any filled-in demo fields are clearly labeled on screen).
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy only drafts recommendations for a human leader to review and approve in the Decision Queue — it never changes bed assignments or patient records on its own.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. The screen opens with **Needs action now**, a ranked list of measures outside their target band (most serious first).
2. Scan each row for the **measure**, its **current value and target**, and the **recorded owner** (shown as **"Not recorded"** if no one owns it yet).
3. Five rows appear first. Select **"Show N more"** to reveal the rest of the list.
4. Use the row controls to take the next step:
   - **Open the domain** (such as **Open capacity** or **Open flow and transport**) to inspect the underlying detail.
   - **Acknowledge** on an open alert to take ownership so the rest of the hospital sees who is handling it.
   - **Draft** *(shown only when Eddy is turned on)* to open a pre-filled proposal for your review.
5. On a **unit wall display**, **Needs action now** shows the same ranked list in larger type with **no controls**.

### Deciding Items in the Decision Queue
1. From the Cockpit, look at **Waiting for a decision** beside **Needs action now** to see pending items, then open the queue — or go to **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each waiting item shows its **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to read the supporting evidence for that proposal.
4. Choose **"Approve"** to accept it, or choose **"Reject"**, enter an optional reason, and confirm the rejection.

---

## Ready Now: Capacity Huddles and Discharge Priorities

### Running the Unit Huddle
1. Open **Unit Huddle** under **Workspaces > Capacity**. If you cover more than one unit, choose your unit from the **Unit** selector at the top.
2. Complete **Step 1: expected discharges by 2 pm** by filling in every discharge count (including zeros), then select **"Save capacity"**.
3. Complete **Step 2: expected admissions by 2 pm** by entering expected demand by source (Emergency, Operating Room, Transfer, and Direct), then select **"Save demand"**.
4. Once both steps are saved, select **"Step 3: Compute bed-need"** in the right-hand panel to update your unit's bed need alongside live census and reliability.
5. Under **Barriers to discharge**, review each open barrier's category, owner (or **"Not recorded"**), and time open (shown in hours and minutes), and select **"Mark resolved"** when cleared.

### Running the Service Huddle
1. Open **Service Huddle** under **Workspaces > Capacity** to review **Unit Metrics**, **Care Setting**, and **Workload** (Critical, Guarded, and Stable tiers).
2. Under **Units and Departments**, filter by unit or service beside the heading to scan room, encounter, stay, workload, and care-team assignments.
3. If your hospital displays the **Lab readiness forecast — planning aid (synthetic)** card below the table, treat it strictly as a planning aid separate from observed readiness.

### Working Discharge Priorities
1. Open **Discharge Priorities** under **Workspaces > Capacity**. Note the subtitle: this ranking is estimated from length of stay, open barriers, and acuity — it is **not a clinical assessment**.
2. Filter by **Hospital**, **Service**, or **Unit**. The board opens automatically on the most urgent tier that has patients (**Priority 1** through **Priority 4**); select any tier card to switch.
3. Review each patient's stay against expected stay, readiness label (*Well past expected stay*, *Past expected stay*, or *Not yet ready*), unit capacity, discharge risk, and any clickable ancillary readiness checks, discharge transport status, or unit staffing links.

### Transport, Staffing Office & Ancillary Checks
- **Transport Requests & queues** *(Workspaces > Transport)*: Each active move shows the next forward action first (such as **Dispatch**, **Start en route**, or **Complete**). Cancelling, escalating, or marking a patient not ready sits behind **"Stop or escalate"** and asks for a reason. On a live feed, an empty list simply says no active requests.
- **Staffing Office** *(Workspaces > Staffing)*: Units at risk and open staffing requests sit above the reference workforce roster. If current-shift staffing requirements are not recorded, coverage, units at risk, and gap headcount read **"Unknown"** rather than zero.
- **Discharge Meds, Pending Labs & Radiology Reads** *(Workspaces > Pharmacy, Laboratory, Radiology)*: Ages, lags, and timers read in hours and minutes (for example, *"14 hr 22 min"*), and filter labels read as plain words with clinical abbreviations upper-case (such as **"STAT"**, **"First dose"**, **"ED"**, and **"OR gate"**).

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Sign in & manage your account** *(Sign In, Change Password, User Profile in user menu)* | How do I sign in, update a required password, or review my account profile? | Your staff sign-in. Single sign-on is off unless your hospital has turned it on. | `screens pending redesign` |
| **Monitor your unit on the Command Cockpit & wall display** *(Cockpit)* | What is my unit's current occupancy, alert level, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Review & decide drafted actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there drafted barrier flags or flow actions waiting for human sign-off? | Your staff sign-in (human approval rules apply in the web session). Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Ask Eddy for a unit briefing or draft** *(Eddy dock in the top bar)* | Can Eddy summarize unit discharge blockers or draft a barrier/transport recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Unit Huddle** *(Unit Huddle — Workspaces > Capacity)* | Which patients on my unit are expected to discharge by 2 pm, what is our bed need, and which barriers can be resolved? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Run the Service Huddle** *(Service Huddle — Workspaces > Capacity)* | Across our medical or surgical service line, which discharges are on track or blocked? | Your staff sign-in. Uses live hospital records (optional synthetic lab readiness forecast is labeled on screen). | `Walkthrough ready (screenshots held)` |
| **Track unit beds & incoming transfers** *(Bed Tracking — Workspaces > Capacity)* | Which beds on my unit are occupied, dirty, reserved, or ready for admissions? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Inspect patient flow bottlenecks** *(Patient Flow 4D — Workspaces > Capacity)* | Where are incoming or discharging patients stalling across hospital stages? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `screens pending redesign` |
| **Coordinate Interdisciplinary Virtual Rounds** *(Virtual Rounds — Workspaces > Capacity)* | What is our bedside rounding order, estimated arrival time, and team input checklist? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |
| **Check unit ancillary waits** *(Ancillary Services — Workspaces > Capacity)* | Which imaging, lab, or pharmacy turnaround delays are holding up unit discharges? | Your staff sign-in. Uses live unit lists with simulated per-unit wait-time estimates. | `screens pending redesign` |
| **Prioritize discharges** *(Discharge Priorities — Workspaces > Capacity)* | Which patients should be prioritized for discharge across Priority 1–4 tiers, and what ancillary or transport items remain open? | Your staff sign-in. Uses live hospital records. Estimated operational ranking, not a clinical assessment. | `Walkthrough ready (screenshots held)` |
| **Review stay-risk indicators** *(Risk Assessment — Workspaces > Capacity)* | Which patients show elevated extended-stay operational risk? | Your staff sign-in. Uses live hospital records. Risk Assessment is an operational planning proxy, not a validated clinical readmission score. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request & track patient transport** *(Requests, Inpatient, Discharge, and Care Transitions — Workspaces > Transport)* | How do I request intrahospital or discharge transport and follow each move's next step? | Your staff sign-in; creating or updating requests needs the transport request permission. Uses live hospital records (next forward verb first; stopping outcomes behind "Stop or escalate"). | `Walkthrough ready (screenshots held)` |
| **Check shift nursing coverage** *(Staffing Office — Workspaces > Staffing)* | What is our current shift coverage, units at risk, and open-shift fulfillment status? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are not recorded; rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready (screenshots held)` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check discharge medication readiness** *(Discharge Med Readiness — Workspaces > Pharmacy)* | Are discharge prescriptions reconciled and ready before patient release? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word filter labels). | `Walkthrough ready (screenshots held)` |
| **Check decision-pending labs & imaging reads** *(Decision-Pending Results — Workspaces > Laboratory; Reads & Results — Workspaces > Radiology)* | Are pending lab results or diagnostic reads holding up a discharge decision? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Uses live records (durations in hours and minutes; plain-word labels like "STAT", "ED", "OR gate"; morning lab readiness includes an optional labeled planning model). | `Walkthrough ready (screenshots held)` |
| **Bed cleaning turns (EVS)** *(Hummingbird mobile app)* | How do Environmental Services staff work room clean requests? | Handled by Environmental Services staff in the Hummingbird mobile app rather than on the desktop website. | `mobile app only` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Refer eligible patients to Hospital-at-Home** *(Referrals & Eligibility and Transitions of Care — Workspaces > Home Hospital)* | Is a stable inpatient or ED patient eligible for transfer to the Virtual Ward? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |
| **Monitor assigned Virtual Ward patients** *(Virtual Ward Command, Virtual Bed Board, and Field Ops & Logistics — Workspaces > Home Hospital)* | Which Hospital-at-Home patients have rising early-warning alerts or pending field visits? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |
| **Answer Nightingale patient messages** *(Patient Message Inbox — Workspaces > Patient Communications)* | Which patient messages are assigned to my care team's responsibility pool? | Needs the view patient communications permission to read, plus the respond patient communications permission and active pool membership to claim, reply, or close. Off unless your hospital has turned it on. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track unit PDSA improvement cycles** *(PDSA Cycles, Active Cycles, and Bottlenecks — Study > Improvement)* | How do we test a discharge or rounding workflow change and review recurring bottlenecks? | Your staff sign-in. Uses live hospital records (Bottlenecks labels demo panels in rehearsal mode). | `screens pending redesign` |
| **Preview the Care Pathway Demo** *(Pathway Journey Demo — Workspaces > Care Pathways)* | How is an educational care pathway journey structured? | Your staff sign-in. Uses a synthetic read-only demo scenario. Off unless your hospital has turned it on. | `screens pending redesign` |

---

## Methods & Operational Notes

Unit workflows follow the IHI Real-Time Demand & Capacity (RTDC) huddle cycle, CMS geometric mean length-of-stay benchmarks paired with an internal operational risk proxy, an institutional acuity-weighted nursing capacity heuristic (not statutory staffing ratios), a deterministic Virtual Rounds queue and ETA model, and a 5-vital remote-monitoring early warning score for Hospital-at-Home. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
