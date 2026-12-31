# Executive Handbook

**Who this guide is for:** Hospital executives (COO, CNO, CMO, VP of Operations) and read-only operational observers.  
**Scope:** Staff desktop web application and executive wall displays. Mobile companion workflows (Hummingbird) and patient-facing apps (Nightingale) are separate products.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus

Hospital executives and read-only observers work primarily at the **Cockpit** and **Study** levels: reading the daily Executive Brief, monitoring house-wide capacity and quality alerts, reviewing multi-week utilization and turnaround trends across RTDC, Perioperative, Emergency, and Ancillary departments, and testing strategic capacity investments in the Scenario Workbench.

- **Read-only posture:** Executive accounts focus on visibility, trend review, and strategic planning rather than front-line dispatch, bed placement, or user administration.
- **Durations & charts:** Elapsed times past one minute show hours and minutes only (for example, *"16 hr 23 min"*, never seconds). Every chart inherits the Zephyrus light/dark theme with readable 12px minimum text.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy provides concise operational briefings and never executes changes automatically.

---

## Walkthroughs by Area

### Cockpit, Wall Display, Executive Brief & Decision Queue
- **Cockpit ("Needs action now") & Wall Display:** Open **Cockpit** from the top bar. It opens with **Needs action now** (most serious first), showing each measure, value and target, and recorded owner (or **"Not recorded"**). Five rows appear first; **"Show N more"** reveals the rest. On desktop, rows let you **open the domain**, **Acknowledge** an open alert, or *(when Eddy is turned on)* start a **Draft**. On an **executive wall display**, **Needs action now** shows the same list in larger type with **no controls**.
- **Executive Brief** *(Study > Overview)*: Structured executive briefing covering **Situation**, **Recommended plan**, **Measured impact**, **Source lineage & trust**, and **Governance trace**.
- **Decision Queue** *(Waiting for a decision on Cockpit; **Decision Queue** under **Study > Overview**, formerly Agent Inbox)*: Lists each pending approval with **risk in words**, **owner**, and **waiting time**. Select **"Review and decide"** to view supporting evidence; authorized decision-makers can choose **"Approve"** or **"Reject"** (with an optional reason), while read-only accounts are directed to the item's owner or a supervisor.

### Cross-Hospital Trends, Forecasts & Strategic Planning
- **Capacity Trends & Forecasts** *(RTDC Utilization, Performance, Resource Analytics, Trends — Study > Analytics; Demand Forecast, Resource Planning — Workspaces > Capacity)*: Track house and unit occupancy, length of stay vs. GMLOS, discharge by noon, forecast reliability, staffing coverage gaps, day-of-week patterns, and multi-day demand vs. staffed capacity.
- **Surgical Efficiency** *(Block Utilization, OR Utilization, Primetime Utilization, Room Running, Turnover Times — Study > Analytics)*: All six perioperative analysis pages adapt cleanly to light and dark themes. **OR Utilization** opens on a flattened overview (efficiency, opportunity, 0–100 utilization trends, specialty mix, and **Room Utilization** showing one bar per room over a 10-hour core day, highest first).
- **Emergency, Transport, Staffing & Ancillary Benchmarks** *(ED Wait Time, ED Resource Analytics, Transport Analytics, Radiology TAT, IR Suite Utilization, Laboratory TAT, Pharmacy TAT — Study > Analytics; Staffing Office — Workspaces > Staffing)*: Compare door-to-provider and wait intervals by ESI, ED occupancy and throughput, transport mix and operational measures, governed ancillary turnaround waterfalls/medians/P90s, and live staffing coverage (which reads **"Unknown"** when current-shift requirements are absent, placing gaps above the reference roster).
- **Operations Intelligence, Scenario Workbench & Improvement** *(Intelligence Hub, Live Signals, Retrospective Review, Predictive Planning, Process Intelligence, Opportunity Portfolio, Scenario Workbench, Data Quality — Study > Analytics; Active Cycles, Opportunities, PDSA Cycles — Study > Improvement)*: Review system-wide signals, prioritized opportunities, data-quality checks, interactive capacity what-if models (**Scenario Workbench**, simulated planning model), and active PDSA cycles. **Home Hospital** and **Patient-Flow Arena** are off unless your hospital has turned them on.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor the Command Cockpit & wall display** *(Cockpit, including domain drill-downs and wall-display mode)* | How is the hospital performing today, and what needs action now across capacity, ED, perioperative, flow, and quality? | Your staff sign-in. Uses live hospital records (rehearsal environments and early rollouts label any demo sparklines or scorecards). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Read the Executive Brief** *(Executive Brief — Study > Overview)* | What are the top operational risks, drivers, and recommended actions for leadership today? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Inspect & decide governance drafts** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Which operational or AI-assisted recommendations are waiting for a decision, and what evidence backs them? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Ask Eddy for an executive briefing** *(Eddy dock in the top bar)* | Can Eddy summarize today's house-wide operational posture? | Your staff sign-in. Off unless your hospital has turned it on. | `Off unless turned on` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review capacity & throughput trends** *(RTDC Utilization, RTDC Performance, RTDC Resource Analytics, and RTDC Trends — Study > Analytics)* | How are occupancy, length of stay, and throughput trending across facilities and units? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Review multi-day capacity forecasts** *(Demand Forecast and Resource Planning — Workspaces > Capacity)* | What admission demand and staffing pressure are projected over the coming week? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 3. Perioperative
*Technical details: [Capability Reference §3](../capability-reference.md#3-perioperative)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review surgical asset & block efficiency** *(Block Utilization, OR Utilization, Primetime Utilization, Room Running, and Turnover Times — Study > Analytics)* | Are surgical blocks, core-day OR hours, and turnover times meeting hospital efficiency targets? | Your staff sign-in. Uses live hospital records (OR Utilization overview uses flattened cards and light/dark-themed charts). | `Walkthrough ready` |

### 4. Emergency
*Technical details: [Capability Reference §4](../capability-reference.md#4-emergency)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ED wait-time & crowding trends** *(ED Wait Time and ED Resource Analytics — Study > Analytics)* | How are ED wait times, boarding hours, and resource utilization evolving over time? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review Staffing Office posture** *(Staffing Office — Workspaces > Staffing)* | Which units have shift staffing gaps or open requests, and are shift requirements recorded? | Your staff sign-in. Uses live hospital records (reads "Unknown" when shift requirements are absent; gaps and open requests appear above the reference workforce roster; rehearsal environments label synthetic assumptions). | `Walkthrough ready` |
| **Review Transport Analytics** *(Transport Analytics — Study > Analytics)* | How are transport response times, request mix, and vendor dependency trending across the hospital? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review ancillary turnaround benchmarks** *(Radiology TAT, IR Suite Utilization, Laboratory TAT, and Pharmacy TAT — Study > Analytics)* | How are Radiology, Interventional Radiology, Laboratory, and Pharmacy turnaround times performing? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 7. Home and Patient Messages
*Technical details: [Capability Reference §7](../capability-reference.md#7-home-and-patient-messages)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor Virtual Ward scale & safety** *(Virtual Ward Command and Virtual Bed Board — Workspaces > Home Hospital)* | How many acute patients are cared for in Hospital-at-Home and how is the program scaling? | Your staff sign-in. Uses live hospital records. Off unless your hospital has turned it on. | `Off unless turned on` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review Operations Intelligence & Opportunities** *(Intelligence Hub, Live Signals, Retrospective Review, Predictive Planning, Process Intelligence, Opportunity Portfolio, and Data Quality — Study > Analytics)* | Where are our highest-value throughput opportunities and how reliable is our operational data? | Your staff sign-in. Uses live hospital records (Predictive Planning includes a labeled surge heuristic; Opportunity Portfolio uses rule-assigned priority rankings). | `Walkthrough ready` |
| **Model strategic capacity scenarios** *(Scenario Workbench — Study > Analytics)* | What is the projected impact of opening beds, accelerating discharges, or shifting surgical schedules? | Your staff sign-in. Uses an interactive simulated planning model. | `Walkthrough ready` |
| **Review process maps & improvement portfolio** *(Patient-Flow Arena — Study > Analytics; Active Cycles, Opportunities, and PDSA Cycles — Study > Improvement)* | Which cross-department process deviations and active improvement cycles are delivering results? | Your staff sign-in. Uses live hospital records (Patient-Flow Arena is off unless your hospital has turned it on). | `Walkthrough ready` *(Arena off unless turned on)* |

---

## Methods & Operational Notes

Executive summaries and trend screens draw on IHI RTDC, NEDOCS, AACD surgical metrics, CMS length-of-stay and HCAHPS quality standards, Surviving Sepsis Campaign and WHO hand-hygiene bundle indicators, and object-centric process intelligence. All charts inherit the Zephyrus light/dark theme with readable 12px minimum text, and elapsed durations past a minute show hours and minutes only (never seconds). Full citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
