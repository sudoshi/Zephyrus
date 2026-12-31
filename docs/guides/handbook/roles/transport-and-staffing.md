# Transport and Staffing Coordinator Handbook

**Who this guide is for:** Transport dispatchers, transfer center coordinators, transport operations leads, and staffing office coordinators.  
**Scope:** Staff desktop web application and dispatch or staffing-office wall displays. Transporter mobile workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, and Hospital Bed Meeting (Global Huddle)** walkthroughs ready below *(screenshots held until remaining domains merge)*; Transport, Staffing, and remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

This guide supports two closely linked logistics teams:
1. **Transport & Transfer Operations:** Triage incoming move requests, assign transporters, manage inpatient, discharge, EMS, and care-transitions queues, and coordinate inter-facility transfers.
2. **Staffing Office:** Monitor shift-level nursing and clinical staffing coverage, fill open shifts, allocate float-pool resources, and coordinate unit roster alignment with enterprise administrators.

- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft transport dispatch or staffing huddle recommendations that wait for human approval in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of measures outside their target band (most serious first).
2. Each row shows the **measure**, its **value and target**, and the **recorded owner** (or **"Not recorded"**). Five rows show initially; select **"Show N more"** to reveal the rest.
3. Act from the row:
   - Select **Open flow and transport** or **Open staffing** (or another domain button) to inspect the underlying backlog.
   - Select **Acknowledge** on an open alert to take ownership.
   - Select **Draft** *(when Eddy is turned on)* to draft a dispatch or huddle proposal for review.
4. On **dispatch or staffing-office wall displays**, **Needs action now** shows the same ranked list with **no controls**.

### Deciding Items in the Decision Queue
1. Check **Waiting for a decision** beside **Needs action now** on the Cockpit to open the queue, or open **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each waiting item lists **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to view the supporting evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

### Checking House-Wide Demand at the Hospital Bed Meeting
- Open **Global Huddle** (*Hospital Bed Meeting*) under **Workspaces > Capacity** to see the **Unit bed need** table (units short of beds appear first, with open beds now, expected discharges, expected admissions, and bed need by 2 pm) so transport and float staffing can prepare for peak turn windows.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor flow & staffing alerts on the Cockpit & wall display** *(Cockpit — including Flow and Staffing detail)* | Are transport backlogs or shift staffing gaps triggering alerts that need action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Review & decide drafted dispatch & huddle actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there drafted transport dispatch or staffing huddle actions waiting for human sign-off? | Your staff sign-in (human web approval rules apply). Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Ask Eddy for a queue or coverage summary** *(Eddy dock in the top bar)* | Can Eddy summarize transport backlogs or shift deficits and draft a recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Align with the Hospital Bed Meeting (Global Huddle)** *(Global Huddle — Workspaces > Capacity)* | Which units are short of beds by 2 pm and expecting the highest discharge and admission volume? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Check Bed Tracking & Resource Planning** *(Bed Tracking and Resource Planning — Workspaces > Capacity)* | Which individual beds are turning over and what multi-day capacity demand is forecast? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Intake & triage Transport Requests** *(Requests — Workspaces > Transport)* | What new patient move requests have arrived and what priority or equipment do they need? | Your staff sign-in; creating or editing requests needs the transport request permission. Uses live hospital records. | `screens pending redesign` |
| **Run the Transport Dispatch Board** *(Dispatch — Workspaces > Transport)* | Which transporter or team should take the next job, and which active runs are overdue? | Your staff sign-in; dispatching needs the transport dispatch permission and updating job progress needs the transport progress permission. Uses live hospital records. | `screens pending redesign` |
| **Work Inpatient, Discharge, EMS & Care Transitions queues** *(Inpatient, Discharge, EMS, and Care Transitions — Workspaces > Transport)* | How are specialized transport queues moving across internal transfers, discharges, EMS, and post-acute handoffs? | Your staff sign-in (changes require the matching transport request, dispatch, or progress permission). Uses live hospital records. | `screens pending redesign` |
| **Coordinate Inter-Facility Transfers** *(Transfers — Workspaces > Transport)* | What regional transfer requests and hospital diversion states affect sending or receiving patients? | Your staff sign-in (changes require transport permissions). Currently uses a simulated regional hospital network and diversion scenarios. | `screens pending redesign` |
| **Check Transport Resources** *(Transport Resources — Workspaces > Transport)* | How many transport staff and vendor units are available versus actively assigned? | Your staff sign-in. Uses a configured baseline team count minus live active assignments. | `screens pending redesign` |
| **Review Transport Analytics** *(Transport Analytics — Study > Analytics)* | What are our response times, completion times, and peak demand windows by origin and destination? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Operate the Staffing Office** *(Staffing Office — Workspaces > Staffing)* | Which units have open clinical shifts, acuity-weighted deficits, or pending float requests? | Your staff sign-in; filling or updating shifts needs the staffing operations permission. Uses live hospital records (rehearsal environments label synthetic workforce assumptions). | `screens pending redesign` |
| **Review Staffing Alignment Administration** *(Staffing Alignment — Workspaces > Staffing)* | How are imported staff rosters aligned to hospital units and roles? | Needs the manage enterprise setup permission (typically held by enterprise or facility administrators). Uses live hospital records. | `screens pending redesign` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Coordinate Hospital-at-Home field logistics** *(Field Ops & Logistics and Transitions of Care — Workspaces > Home Hospital)* | What mobile nursing visits, equipment deliveries, and home-transfer runs are scheduled? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track transport & staffing improvement cycles** *(Retrospective Review — Study > Analytics; Bottlenecks and PDSA Cycles — Study > Improvement)* | Where are recurring transport delays or staffing shortfalls showing up over time? | Your staff sign-in. Uses live hospital records (Bottlenecks labels demo panels in rehearsal mode). | `screens pending redesign` |

---

## Methods & Operational Notes

Staffing office capacity indicators use an institutional acuity-weighted nursing capacity heuristic (not statutory staffing ratios) alongside IHI RTDC demand-capacity reconciliation. Full citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
