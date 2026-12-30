# Transport and Staffing Coordinator Handbook

**Who this guide is for:** Transport dispatchers, transfer center coordinators, transport operations leads, and staffing office coordinators.  
**Scope:** Staff desktop web application and dispatch or staffing-office wall displays. Transporter mobile workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step instructions and screenshots will be added as each section's updated screens arrive).  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

This guide supports two closely linked logistics teams:
1. **Transport & Transfer Operations:** Triage incoming move requests, assign transporters, manage inpatient, discharge, EMS, and care-transitions queues, and coordinate inter-facility transfers.
2. **Staffing Office:** Monitor shift-level nursing and clinical staffing coverage, fill open shifts, allocate float-pool resources, and coordinate unit roster alignment with enterprise administrators.

- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft transport dispatch or staffing huddle recommendations that wait for human approval in the Agent Inbox.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor flow & staffing alerts on the Cockpit** *(Cockpit — Flow view)* | Are transport backlogs or shift staffing gaps triggering house-wide flow alerts? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). | `screens pending redesign` |
| **Review drafted dispatch & huddle actions** *(Agent Inbox — Study > Analytics)* | Are there drafted transport dispatch or staffing huddle actions waiting for human sign-off? | Your staff sign-in (human web approval rules apply). Uses live hospital records. | `screens pending redesign` |
| **Ask Eddy for a queue or coverage summary** *(Eddy dock in the top bar)* | Can Eddy summarize transport backlogs or shift deficits and draft a recommendation? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Align transport & staffing with the Global Huddle** *(Global Huddle, Bed Tracking, and Resource Planning — Workspaces > Capacity)* | Which planned discharges, incoming admissions, and unit openings will drive peak transport and float demand today? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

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
