# Transport and Staffing Coordinator Handbook

**Who this guide is for:** Transport dispatchers, transfer center coordinators, transport operations leads, and staffing office coordinators.  
**Scope:** Staff desktop web application and dispatch or staffing-office wall displays. Transporter mobile workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Hospital Bed Meeting (Global Huddle), Transport worklists/Dispatch/Resources/Transfers, and Staffing Office** walkthroughs ready below *(screenshots held until remaining domains merge)*; Transport Analytics, Staffing Alignment, and remaining screens are **`screens pending redesign`**.  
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

## Ready Now: Transport Operations and Staffing Office

### Working Transport Queues & Dispatch
1. Open **Requests**, **Dispatch**, **Inpatient**, **Transfers**, **Discharge**, **EMS**, or **Care Transitions** under **Workspaces > Transport**.
2. Every active request row puts the **next forward step first** as a clear action verb — **Dispatch**, **Arrive at pickup**, **Patient ready**, **Pick up**, **Start en route**, **Arrive at destination**, **Start handoff**, **Structured handoff**, or **Complete** — alongside its due time in hours and minutes.
3. Outcomes that interrupt or end a move (**Patient not ready…**, **Escalate…**, **Mark failed…**, and **Cancel request…**) sit behind the **"Stop or escalate"** disclosure so they never sit right beside the next forward step; each prompts for a reason.
4. On a live feed, an empty worklist reads **"No active transport requests"** (`New requests appear here as they are raised.`). The **"Create sample request (demo)"** button appears only on synthetic demonstration data.

### Checking Transport Resources & Interfacility Transfers
- **Transport Resources** *(Workspaces > Transport)*: Under **Internal Resources**, note the explicit label that capacity is a **configured planning figure, not a live count** — only busy counts come from active assignments.
- **Interfacility Transfers** *(Workspaces > Transport)*: Below the live transfer worklist, **Regional Transfer Optimization** displays an explicit notice: **"Demonstration network. Facilities, open beds and scores are seeded examples, not a live regional feed."**

### Operating the Staffing Office
1. Open **Staffing Office** under **Workspaces > Staffing**.
2. Review the top tiles: **Coverage**, **Units at risk**, **Gap headcount**, and **Open requests**. When no current-shift staffing requirements are recorded, **Coverage**, **Units at risk**, and **Gap headcount** all read **"Unknown"** rather than zero.
3. Work operational priorities from the top down: **units at risk** and the **gap-mitigation / open-request queue** appear first, with the reference workforce roster below.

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
| **Intake & triage Transport Requests** *(Requests — Workspaces > Transport)* | What new patient move requests have arrived and what priority or equipment do they need? | Your staff sign-in; creating or editing requests needs the transport request permission. Forward action verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live hospital records ("Create sample request (demo)" appears only on demonstration data). | `Walkthrough ready (screenshots held)` |
| **Run the Transport Dispatch Board** *(Dispatch — Workspaces > Transport)* | Which transporter or team should take the next job, and what is the next step for each active run? | Your staff sign-in; dispatching needs the transport dispatch permission and updating job progress needs the transport progress permission. Forward verbs (Dispatch, Start en route, Complete) appear first; stopping outcomes sit behind "Stop or escalate". Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Work Inpatient, Discharge, EMS & Care Transitions queues** *(Inpatient, Discharge, EMS, and Care Transitions — Workspaces > Transport)* | How are specialized transport queues moving across internal transfers, discharges, EMS, and post-acute handoffs? | Your staff sign-in (changes require the matching transport request, dispatch, or progress permission). Forward verbs appear first; stopping outcomes sit behind "Stop or escalate". Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Coordinate Inter-Facility Transfers** *(Transfers — Workspaces > Transport)* | What transfer requests are active, and how does the demonstration regional panel score destinations? | Your staff sign-in (changes require transport permissions). Transfer worklist uses live records; Regional Transfer Optimization is explicitly labeled a demonstration network of seeded examples. | `Walkthrough ready (screenshots held)` |
| **Check Transport Resources** *(Transport Resources — Workspaces > Transport)* | How many transport teams and vendor units are busy versus configured planning capacity? | Your staff sign-in. Explicitly labeled as a configured planning figure (not a live count), with busy counted from active assignments. | `Walkthrough ready (screenshots held)` |
| **Review Transport Analytics** *(Transport Analytics — Study > Analytics)* | What are our response times, completion times, and peak demand windows by origin and destination? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Operate the Staffing Office** *(Staffing Office — Workspaces > Staffing)* | Which units are at risk, what open staffing requests need fulfillment, and are shift requirements recorded? | Your staff sign-in; filling or updating shifts needs the staffing operations permission. Reads "Unknown" when shift requirements are absent; gaps and open requests sit above the reference workforce roster (rehearsal environments label synthetic workforce assumptions). | `Walkthrough ready (screenshots held)` |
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
