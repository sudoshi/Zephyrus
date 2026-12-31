# Ancillary Leads Handbook

**Who this guide is for:** Radiology leads, radiologists, imaging technologists, sonographers, medical laboratory scientists, pharmacists, pharmacy technicians, and process improvement leads (plus a mobile-only cross-reference for Environmental Services).  
**Scope:** Staff desktop web application and department wall displays. Environmental Services bed-cleaning workflows run in the separate Hummingbird mobile app, and patient-facing apps (Nightingale) are separate products.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Diagnostic Imaging, Clinical Laboratory & Blood Bank, Inpatient Pharmacy, and Process Improvement leads use Zephyrus to keep ancillary turnaround times from becoming hidden discharge or Emergency Department delays. Each department has a live operational flow board, specialized worklists, turnaround alerts, and retrospective turnaround studies.

- **Key permissions:** Patient-level detail on Radiology, Laboratory, and Pharmacy boards requires the ancillary patient detail permission; flagging or resolving operational barriers requires the ancillary barriers permission; Controlled Substances requires the dedicated controlled substances permission.
- **Environmental Services (EVS):** Bed-cleaning requests are handled by EVS staff in the Hummingbird mobile app — there is no standalone desktop EVS board.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft barrier flags or PDSA improvement proposals for human review in the Decision Queue.

---

## Walkthroughs by Area

### Cockpit, Decision Queue & Capacity Demand
- **Cockpit ("Needs action now"):** Open **Cockpit** from the top bar. It opens with **Needs action now** (most serious first), showing each measure, value and target, and recorded owner (or **"Not recorded"**). Five rows appear first; **"Show N more"** reveals the rest. Select **Open radiology**, **Open laboratory**, or **Open pharmacy** for detail, **Acknowledge** an open alert to take ownership, or **Draft** *(when Eddy is turned on)* to propose a barrier or PDSA action. On **department wall displays**, **Needs action now** shows the same list with **no controls**.
- **Decision Queue** *(Waiting for a decision on Cockpit; **Decision Queue** under **Study > Overview**, formerly Agent Inbox)*: Each item shows **risk in words**, **owner**, and **waiting time**; select **"Review and decide"** to view evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).
- **Capacity Demand** *(Discharge Priorities, Global Huddle, Ancillary Services — Workspaces > Capacity)*: **Discharge Priorities** opens on the most urgent non-empty **Priority 1–4** tier with clickable ancillary readiness checks; **Hospital Bed Meeting** lists units short of beds by 2 pm first; **Ancillary Services** displays simulated per-unit wait-time estimates alongside live unit lists.

### Radiology, Laboratory, Blood Bank & Pharmacy Operational Boards
- **Hours and minutes + plain-word filter labels across all three departments:** Order ages, lags, frozen-section timers, and time-to-start read as **hours and minutes** (for example, *"14 hr 22 min"*, *"12 hr 28 min lag"*, *"2 hr 15 min to start"*; chart axes stay in minutes). Filter and state labels read as plain words with clinical abbreviations upper-case (**"STAT"**, **"First dose"**, **"ED"**, **"OR gate"**, **"CT"**, **"MRI"**, **"IV"**, **"MTP"**, **"BUD"**).
- **Flow Boards & Worklists:** Use **Imaging Flow Board**, **Laboratory Flow Board**, and **Medication Flow Board** to scan oldest open items and barrier counts, open specialized worklists (**Order Worklist**, **Reads & Results**, **Specimen Tracker**, **Decision-Pending Results**, **AP Case Aging**, **Discharge Med Readiness**, **IV Room & Batches**, **Dispense & Delivery**, **Controlled Substances**), and annotate barriers when authorized.
- **Blood Bank Readiness ("Needs action" first)** *(Workspaces > Laboratory)*: Review **Cases shown**, **Required**, **Ready**, and **Active MTP**, and filter by **Gate state**, **Product class**, **Service**, or **Room** (**Apply filters**). With **Gate state** on all cases, the board leads with **"Needs action"** (blocked cases, active MTP, or unknown readiness on a required product), followed by counted expandable lists for **"Ready"** and **"No blood requirement"**. Choosing a specific **Gate state** shows every matching case in full.
- **Modality Utilization** *(Workspaces > Radiology)*: Review **Scanner operating-window partition** and **Scanner interval detail** (**Staffed window**, **Machine utilization**, **Exam activity**, **Unplanned downtime**), and use **Apply** to filter declared staffed operating windows.

### Ancillary Turnaround Studies & Process Improvement
- **Turnaround & IR Suite Studies** *(Radiology TAT, IR Suite Utilization, Laboratory TAT, Pharmacy TAT — Study > Analytics)*: All charts inherit the Zephyrus light/dark theme with readable 12px minimum text. Filter and select **Apply** (or **Apply bounded filters**) to inspect governed segment waterfalls, order-to-final/verification/administration medians and P90s, breach or missing-dose Paretos, coverage and exclusion ledgers, and IR room utilization/gates.
- **Process Improvement & PDSA** *(Bottlenecks, Process Analysis, Root Cause, Active Cycles, PDSA Cycles, Opportunities, Library — Study > Improvement)*: Review bottleneck signals, interactive **Process Maps** and **Process Variants** (note Statistics and Optimization tabs are planned), **Root Cause Analysis** items and details, **Active Cycles** (reported barriers + active PDSA cycles), **PDSA Cycles** (create and track **Do, Study, Act** and **Linked Barriers**), **Opportunities**, and **Library** templates.
- **Operations Intelligence** *(Intelligence Hub, Process Intelligence, Opportunity Portfolio, Data Quality — Study > Analytics)*: Review decision questions, process intelligence metrics, prioritized opportunity cards, and data-quality diagnostics. **Patient-Flow Arena** is off unless your hospital has turned it on.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor house-wide & ancillary alerts on the Cockpit & wall display** *(Cockpit)* | Are ED surges, high census, or turnaround breaches triggering alerts that need action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Review & decide drafted operational actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there drafted barrier or improvement recommendations waiting for human sign-off? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Ask Eddy for an ancillary bottleneck summary** *(Eddy dock in the top bar)* | Can Eddy summarize turnaround delays or draft a barrier or PDSA proposal? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `Off unless turned on` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Hospital Bed Meeting & Discharge Priorities** *(Global Huddle and Discharge Priorities — Workspaces > Capacity)* | Which units are short of beds by 2 pm, and which priority discharge patients have pending imaging, lab, or medication checks? | Your staff sign-in. Uses live hospital records (Discharge Priorities is an operational ranking, not a clinical assessment). | `Walkthrough ready` |
| **Review unit ancillary wait estimates** *(Ancillary Services — Workspaces > Capacity)* | What per-unit ancillary turnaround estimates are shown on the capacity summary? | Your staff sign-in. Uses simulated per-unit wait-time estimates alongside live unit lists. | `Walkthrough ready` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

#### Radiology & Diagnostic Imaging
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Imaging Flow Board** *(Imaging Flow Board — Workspaces > Radiology)* | Which modalities or priority tiers are approaching or breaching turnaround targets? | Your staff sign-in; patient detail needs the ancillary patient detail permission and barrier updates need the ancillary barriers permission. Uses live hospital records (durations in hours and minutes; plain-word filter labels like "STAT" and "ED"). | `Walkthrough ready` |
| **Work the Radiology Order Worklist** *(Order Worklist — Workspaces > Radiology)* | Which exams need scheduling, transport, prep, or escalation to avoid turnaround breach? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled breach-risk planning model. | `Walkthrough ready` |
| **Monitor Modality Utilization** *(Modality Utilization — Workspaces > Radiology)* | How heavily loaded are CT, MRI, Ultrasound, and X-ray scanners within staffed windows? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Track Reads & Critical Results** *(Reads & Results — Workspaces > Radiology)* | Which completed studies are awaiting radiologist interpretation or critical-finding handoff? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word report-state labels). | `Walkthrough ready` |
| **Analyze Radiology TAT & IR Suite Utilization** *(Radiology TAT and IR Suite Utilization — Study > Analytics)* | Where are structural order-to-scan, scan-to-read, and Interventional Radiology bottlenecks? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

#### Clinical Laboratory & Blood Bank
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Laboratory Flow Board** *(Laboratory Flow Board — Workspaces > Laboratory)* | Which benches or STAT queues have collection, receipt, or verification backlogs? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live hospital records (durations in hours and minutes; plain-word labels like "STAT", "ED", "OR gate"). | `Walkthrough ready` |
| **Track Specimens** *(Specimen Tracker — Workspaces > Laboratory)* | Where are delayed, hemolyzed, or unreceived specimens stalling? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready` |
| **Prioritize Decision-Pending Lab Results** *(Decision-Pending Results — Workspaces > Laboratory)* | Which pending results are holding up clinical disposition or morning discharge readiness? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled morning-readiness planning model. | `Walkthrough ready` |
| **Monitor Blood Bank Readiness** *(Blood Bank Readiness — Workspaces > Laboratory)* | Which surgical cases need blood action before start, and which are ready or have no blood requirement? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Leads with "Needs action" above expandable "Ready" and "No blood requirement" groups; durations in hours and minutes; plain-word filter labels. Uses live hospital records. | `Walkthrough ready` |
| **Monitor Anatomic Pathology Aging** *(AP Case Aging — Workspaces > Laboratory)* | Which pathology cases are aging past turnaround targets? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready` |
| **Analyze Laboratory TAT** *(Laboratory TAT — Study > Analytics)* | How are collect-to-receive and receive-to-result turnaround percentiles trending? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

#### Inpatient Pharmacy
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Medication Flow Board** *(Medication Flow Board — Workspaces > Pharmacy)* | Where are order-verification, dispensing, or delivery queues backing up? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live hospital records (durations in hours and minutes; plain-word labels like "STAT", "First dose", "ED"). | `Walkthrough ready` |
| **Manage Discharge Med Readiness** *(Discharge Med Readiness — Workspaces > Pharmacy)* | Which patients slated for discharge need medication reconciliation or meds-to-beds completion? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready` |
| **Monitor IV Room & Sterile Batches** *(IV Room & Batches — Workspaces > Pharmacy)* | Are sterile compounding batches on schedule and within sterile Beyond-Use Date limits? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready` |
| **Manage Dispense & Delivery** *(Dispense & Delivery — Workspaces > Pharmacy)* | Which unit deliveries or cabinet restocks face stockout risk? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled stockout forecast model. | `Walkthrough ready` |
| **Audit Controlled Substances** *(Controlled Substances — Workspaces > Pharmacy)* | Are there open controlled-substance discrepancies or DEA audit exceptions? | Needs the controlled substances operations permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready` |
| **Analyze Pharmacy TAT** *(Pharmacy TAT — Study > Analytics)* | How are verify-to-dispense and discharge-medication turnaround times trending? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

#### Environmental Services (Mobile-Only Reference)
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **EVS bed cleaning turns** *(Hummingbird mobile app)* | How do Environmental Services staff receive, start, and finish room cleanings? | Handled in the Hummingbird mobile app with mobile staff permissions; outside desktop web scope. | `Mobile app only` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Lead Process Improvement & PDSA Cycles** *(Bottlenecks, Process Analysis, Root Cause, Active Cycles, PDSA Cycles, Opportunities, and Library — Study > Improvement)* | How do we identify systemic bottlenecks, examine root causes, and run structured PDSA cycles? | Your staff sign-in. Uses live hospital records (Bottlenecks, Process Analysis, and Root Cause label demo examples in rehearsal mode; Process Analysis Statistics and Optimization tabs are planned). | `Walkthrough ready` |
| **Explore Operations Intelligence & Patient-Flow Arena** *(Intelligence Hub, Process Intelligence, Opportunity Portfolio, Data Quality, and Patient-Flow Arena — Study > Analytics)* | Where do multi-department handoffs reveal process delays or conformance deviations? | Your staff sign-in. Uses live hospital records (Patient-Flow Arena and its AI copilot are off unless your hospital has turned them on). | `Walkthrough ready` *(Arena off unless turned on)* |

---

## Methods & Operational Notes

Ancillary boards track operational turnaround and safety compliance aligned with CAP/CLIA laboratory standards, ACR critical-finding communication parameters, AABB Blood Bank standards, USP `<797>` sterile compounding Beyond-Use Date rules, DEA controlled-substance recordkeeping (21 CFR Part 1304), the IHI Model for Improvement (PDSA), and object-centric process mining. Full citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
