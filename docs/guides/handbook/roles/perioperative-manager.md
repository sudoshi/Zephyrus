# Perioperative Manager Handbook

**Who this guide is for:** Perioperative managers, operating room board runners, and operating room nurses.  
**Scope:** Staff desktop web application and surgical suite wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step instructions and screenshots will be added as each section's updated screens arrive).  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Perioperative leaders and OR nursing coordinators use Zephyrus to run live operating room status, manage block schedules and add-on cases, track first-case on-time starts and room turnovers, forecast surgical demand and staffing, and coordinate downstream PACU-to-inpatient bed availability with Capacity Operations.

- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy summarizes OR delays or turnover outliers and drafts barrier or transport proposals for human approval in the Agent Inbox.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Perioperative Cockpit drill-down** *(Cockpit — Perioperative view)* | How is the OR suite tracking against today's schedule, on-time starts, turnovers, and PACU hold alerts? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). | `screens pending redesign` |
| **Review shift briefs & pending actions** *(Executive Brief and Agent Inbox — Study > Analytics)* | Are there perioperative recommendations or cross-department flow drafts waiting for approval? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Ask Eddy for an OR summary or draft** *(Eddy dock in the top bar)* | Can Eddy summarize today's room delays, turnover outliers, or PACU bed holds? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check downstream inpatient & ICU beds** *(Bed Tracking, Global Huddle, and Service Huddle — Workspaces > Capacity)* | Will surgical admissions have clean inpatient or ICU beds ready when cases exit PACU? | Your staff sign-in. Uses live hospital records (Service Huddle includes optional labeled simulated planning aids). | `screens pending redesign` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the live OR Room Status board** *(Room Status — Workspaces > Perioperative)* | Which operating rooms are in surgery, turning over, delayed, or idle right now? | Your staff sign-in. Uses live case data with a simulated daytime operative clock and demo care-team roster (a live OR clock is planned). | `screens pending redesign` |
| **Manage the surgical Block Schedule** *(Block Schedule — Workspaces > Perioperative)* | Which surgical services hold today's and upcoming OR blocks, and where can unused block time be released? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Manage surgical cases & add-ons** *(Case Management — Workspaces > Perioperative)* | How do I review, update, or coordinate scheduled and add-on surgical cases? | Your staff sign-in; creating or editing cases needs the operating room case editing permission. Uses live hospital records. | `screens pending redesign` |
| **Forecast OR utilization, demand & resources** *(Utilization Forecast, Demand Analysis, and Resource Planning — Workspaces > Perioperative)* | What surgical volume, room utilization, and staffing demand are projected over the coming window? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review block, OR & prime-time utilization** *(Block Utilization, OR Utilization, and Primetime Utilization — Study > Analytics)* | Which surgical services consistently under- or over-utilize allocated block and prime-time hours? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Analyze room-running & turnover times** *(Room Running and Turnover Times — Study > Analytics)* | What are our median versus mean room turnover times and late room-running patterns? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Request pre-op & post-op patient transport** *(Requests and Inpatient — Workspaces > Transport)* | How do we bring patients to pre-op holding or move PACU patients to inpatient units? | Your staff sign-in; creating requests needs the transport request permission. Uses live hospital records. | `screens pending redesign` |
| **Check perioperative staffing coverage** *(Staffing Office — Workspaces > Staffing)* | Are OR and PACU nursing and technologist shift slots covered? | Your staff sign-in. Uses live hospital records (rehearsal environments label synthetic workforce assumptions). | `screens pending redesign` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Confirm Blood Bank & pre-op lab readiness** *(Blood Bank Readiness and Decision-Pending Results — Workspaces > Laboratory)* | Are crossmatched blood products and pre-op lab results ready before incision? | Your staff sign-in; patient-level details need the ancillary patient detail permission. Uses live records (morning lab readiness includes an optional labeled planning model). | `screens pending redesign` |
| **Review Interventional Radiology utilization** *(IR Suite Utilization — Study > Analytics)* | How is Interventional Radiology suite demand interacting with procedural scheduling? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Track surgical throughput improvement cycles** *(PDSA Cycles, Bottlenecks, and Root Cause — Study > Improvement)* | How do we measure a turnover-reduction or on-time-start improvement cycle? | Your staff sign-in. Uses live hospital records (Bottlenecks and Root Cause label demo examples in rehearsal mode). | `screens pending redesign` |

---

## Methods & Operational Notes

Perioperative utilization, prime-time, and turnover metrics follow AACD procedural time definitions (reporting both median and mean turnover times alongside an internal per-OR-day capacity heuristic) and AABB blood-readiness monitoring. Full clinical and operational citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
