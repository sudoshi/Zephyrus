# Executive Handbook

**Who this guide is for:** Hospital executives (COO, CNO, CMO, VP of Operations) and read-only operational observers.  
**Scope:** Staff desktop web application and executive wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step instructions and screenshots will be added as each section's updated screens arrive).  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus

Hospital executives and read-only observers work primarily at the **Cockpit** and **Study** levels: reading the daily Executive Brief, monitoring house-wide capacity and quality alerts, reviewing multi-week utilization and turnaround trends across RTDC, Perioperative, Emergency, and Ancillary departments, and testing strategic capacity investments in the Scenario Workbench.

- **Read-only posture:** Executive accounts focus on visibility, trend review, and strategic planning rather than front-line dispatch, bed placement, or user administration.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy provides concise operational briefings and never executes changes automatically.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Command Cockpit & wall display** *(Cockpit, including domain drill-downs and wall-display mode)* | How is the hospital performing today across capacity, ED, perioperative, flow, and quality alerts? | Your staff sign-in. Uses live hospital records (rehearsal environments and early rollouts label any demo sparklines or scorecards). | `screens pending redesign` |
| **Read the Executive Brief** *(Executive Brief — Study > Analytics)* | What are the top operational risks, drivers, and recommended actions for leadership today? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Inspect governance drafts & decisions** *(Agent Inbox — Study > Analytics)* | Which operational or AI-assisted recommendations are pending or decided by operational leaders? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Ask Eddy for an executive briefing** *(Eddy dock in the top bar)* | Can Eddy summarize today's house-wide operational posture? | Your staff sign-in. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review capacity & throughput trends** *(RTDC Utilization, RTDC Performance, RTDC Resource Analytics, and RTDC Trends — Study > Analytics)* | How are occupancy, length of stay, and throughput trending across facilities and units? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Review multi-day capacity forecasts** *(Demand Forecast and Resource Planning — Workspaces > Capacity)* | What admission demand and staffing pressure are projected over the coming week? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review surgical asset & block efficiency** *(Block Utilization, OR Utilization, Primetime Utilization, Room Running, and Turnover Times — Study > Analytics)* | Are surgical blocks, prime-time hours, and turnover times meeting hospital efficiency targets? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ED wait-time & crowding trends** *(ED Wait Time and ED Resource Analytics — Study > Analytics)* | How are ED wait times, boarding hours, and resource utilization evolving over time? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review transport & staffing posture** *(Transport Analytics — Study > Analytics; Staffing Office — Workspaces > Staffing)* | Are transport response times or nursing coverage gaps constraining hospital throughput? | Your staff sign-in. Uses live hospital records (rehearsal environments label synthetic staffing assumptions). | `screens pending redesign` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ancillary turnaround benchmarks** *(Radiology TAT, IR Suite Utilization, Laboratory TAT, and Pharmacy TAT — Study > Analytics)* | How are Radiology, Interventional Radiology, Laboratory, and Pharmacy turnaround times performing? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor Virtual Ward scale & safety** *(Virtual Ward Command and Virtual Bed Board — Workspaces > Home Hospital)* | How many acute patients are cared for in Hospital-at-Home and how is the program scaling? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review Operations Intelligence & Opportunities** *(Intelligence Hub, Live Signals, Retrospective Review, Predictive Planning, Process Intelligence, Opportunity Portfolio, and Data Quality — Study > Analytics)* | Where are our highest-value throughput opportunities and how reliable is our operational data? | Your staff sign-in. Uses live hospital records (Predictive Planning includes a labeled surge heuristic; Opportunity Portfolio uses rule-assigned priority rankings). | `screens pending redesign` |
| **Model strategic capacity scenarios** *(Scenario Workbench — Study > Analytics)* | What is the projected impact of opening beds, accelerating discharges, or shifting surgical schedules? | Your staff sign-in. Uses an interactive simulated planning model. | `screens pending redesign` |
| **Review process maps & improvement portfolio** *(Patient-Flow Arena — Study > Analytics; Active Cycles and PDSA Cycles — Study > Improvement)* | Which cross-department process deviations and active improvement cycles are delivering results? | Your staff sign-in. Uses live hospital records (Patient-Flow Arena is off unless your hospital has turned it on). | `screens pending redesign` |

---

## Methods & Operational Notes

Executive summaries and trend screens draw on IHI RTDC, NEDOCS, AACD surgical metrics, CMS length-of-stay and HCAHPS quality standards, Surviving Sepsis Campaign and WHO hand-hygiene bundle indicators, and object-centric process intelligence. Full citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
