# Charge Nurse Handbook

**Who this guide is for:** Charge nurses, bedside nurses, hospitalists, intensivists, case managers, and discharge coordinators.  
**Scope:** Staff desktop web application and unit wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit and Decision Queue** walkthroughs ready below *(draft PR #141; screenshots pending merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Unit clinical leaders and inpatient care teams use Zephyrus to run unit and service discharge huddles, track bed readiness, clear discharge barriers, request patient transport, follow ancillary turnaround delays, and — where your hospital has turned them on — join Virtual Rounds, refer stable patients to Hospital-at-Home, and answer patient messages.

- **Clinical boundary:** Operational boards support flow and coordination; they never replace the clinical chart in your EHR. Unrecorded patient fields read "Not recorded" (in rehearsal environments, any filled-in demo fields are clearly labeled on screen).
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy only drafts recommendations for a human leader to review and approve in the Decision Queue — it never changes bed assignments or patient records on its own.

---

## Ready Now: Cockpit and Decision Queue

*Documented from draft PR #141; screenshots will be added once merged.*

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

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Sign in & manage your account** *(Sign In, Change Password, User Profile in user menu)* | How do I sign in, update a required password, or review my account profile? | Your staff sign-in. Single sign-on is off unless your hospital has turned it on. | `screens pending redesign` |
| **Monitor your unit on the Command Cockpit & wall display** *(Cockpit)* | What is my unit's current occupancy, alert level, and what needs action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (draft PR #141; screenshots pending merge)` |
| **Review & decide drafted actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there drafted barrier flags or flow actions waiting for human sign-off? | Your staff sign-in (human approval rules apply in the web session). Uses live hospital records. | `Walkthrough ready (draft PR #141; screenshots pending merge)` |
| **Ask Eddy for a unit briefing or draft** *(Eddy dock in the top bar)* | Can Eddy summarize unit discharge blockers or draft a barrier/transport recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Unit Huddle** *(Unit Huddle — Workspaces > Capacity)* | Which patients on my unit are expected to discharge today, and which barriers need escalation? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Run the Service Huddle** *(Service Huddle — Workspaces > Capacity)* | Across our medical or surgical service line, which discharges are on track or blocked? | Your staff sign-in. Uses live hospital records (optional simulated planning aids are labeled on screen). | `screens pending redesign` |
| **Track unit beds & incoming transfers** *(Bed Tracking — Workspaces > Capacity)* | Which beds on my unit are occupied, dirty, reserved, or ready for admissions? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Inspect patient flow bottlenecks** *(Patient Flow 4D — Workspaces > Capacity)* | Where are incoming or discharging patients stalling across hospital stages? | Your staff sign-in (patient-level views require flow-lens access). Live records plus simulated ambient signals; conformance and care-pathway overlays are off unless your hospital has turned them on. | `screens pending redesign` |
| **Coordinate Interdisciplinary Virtual Rounds** *(Virtual Rounds — Workspaces > Capacity)* | What is our bedside rounding order, estimated arrival time, and team input checklist? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |
| **Check unit ancillary waits** *(Ancillary Services — Workspaces > Capacity)* | Which imaging, lab, or pharmacy turnaround delays are holding up unit discharges? | Your staff sign-in. Uses live unit lists with simulated per-unit wait-time estimates. | `screens pending redesign` |
| **Prioritize discharges & review stay-risk indicators** *(Discharge Priorities and Risk Assessment — Workspaces > Capacity)* | Which patients should be prioritized for discharge, and who shows elevated extended-stay operational risk? | Your staff sign-in. Uses live hospital records. Risk Assessment is an operational planning proxy, not a validated clinical readmission score. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request & track patient transport** *(Requests, Inpatient, Discharge, and Care Transitions — Workspaces > Transport)* | How do I request intrahospital or discharge transport for a patient on my unit? | Your staff sign-in; creating or updating requests needs the transport request permission. Uses live hospital records. | `screens pending redesign` |
| **Check shift nursing coverage** *(Staffing Office — Workspaces > Staffing)* | What is our current shift coverage and open-shift fulfillment status? | Your staff sign-in. Uses live hospital records (rehearsal environments label synthetic workforce assumptions). | `screens pending redesign` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check discharge medication readiness** *(Discharge Med Readiness — Workspaces > Pharmacy)* | Are discharge prescriptions reconciled and ready before patient release? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Uses live hospital records. | `screens pending redesign` |
| **Check decision-pending labs & imaging reads** *(Decision-Pending Results — Workspaces > Laboratory; Reads & Results — Workspaces > Radiology)* | Are pending lab results or diagnostic reads holding up a discharge decision? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Uses live records (morning lab readiness includes an optional labeled planning model). | `screens pending redesign` |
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
