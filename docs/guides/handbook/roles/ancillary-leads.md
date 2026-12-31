# Ancillary Leads Handbook

**Who this guide is for:** Radiology leads, radiologists, imaging technologists, sonographers, medical laboratory scientists, pharmacists, pharmacy technicians, and process improvement leads (plus a mobile-only cross-reference for Environmental Services).  
**Scope:** Staff desktop web application and department wall displays. Environmental Services bed-cleaning workflows run in the separate Hummingbird mobile app, and patient-facing apps (Nightingale) are separate products.  
**Status:** **Cockpit, Decision Queue, Capacity Huddle / Discharge Priorities, and Ancillary operational boards (Radiology, Laboratory, Blood Bank, Pharmacy)** walkthroughs ready below *(screenshots held until remaining domains merge)*; Modality Utilization, Study turnaround analytics, and Improvement screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## How You Use Zephyrus on Shift

Diagnostic Imaging, Clinical Laboratory & Blood Bank, Inpatient Pharmacy, and Process Improvement leads use Zephyrus to keep ancillary turnaround times from becoming hidden discharge or Emergency Department delays. Each department has a live operational flow board, specialized worklists, turnaround alerts, and retrospective performance analytics.

- **Key permissions:** Patient-level detail on Radiology, Laboratory, and Pharmacy boards requires the ancillary patient detail permission; flagging or resolving operational barriers requires the ancillary barriers permission; Controlled Substances requires the dedicated controlled substances permission.
- **Environmental Services (EVS):** Bed-cleaning requests are handled by EVS staff in the Hummingbird mobile app — there is no standalone desktop EVS board.
- **AI assistance (Eddy):** Off unless your hospital has turned it on. When on, Eddy can draft barrier flags or PDSA improvement proposals for human review in the Decision Queue.

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

### Working the Cockpit ("Needs action now")
1. Open **Cockpit** from the top bar. It opens with **Needs action now**, a ranked list of measures outside their target band (most serious first).
2. Each row shows the **measure**, its **value and target**, and the **recorded owner** (or **"Not recorded"**). Five rows appear first; select **"Show N more"** to reveal the rest.
3. Act from the row:
   - Select **Open radiology**, **Open laboratory**, or **Open pharmacy** (or another domain button) to jump into that department's detail.
   - Select **Acknowledge** on an open alert to take ownership of it.
   - Select **Draft** *(when Eddy is turned on)* to draft a barrier or improvement proposal for review.
4. On **department wall displays**, **Needs action now** shows the same ranked list with **no controls**.

### Deciding Items in the Decision Queue
1. Use **Waiting for a decision** beside **Needs action now** on the Cockpit to open the queue, or go to **Decision Queue** under **Study > Overview** *(formerly Agent Inbox)*.
2. Each item shows **risk in words**, **owner**, and **waiting time**.
3. Select **"Review and decide"** to view the supporting evidence, then choose **"Approve"** or **"Reject"** (with an optional reason).

### Checking Discharge-Blocking Demand (Capacity)
- Open **Discharge Priorities** under **Workspaces > Capacity** (opens on the most urgent non-empty **Priority 1–4** tier) to spot patients whose imaging, laboratory, or medication readiness checks are holding up release — click any reported readiness check to jump directly to your department board.
- Open **Global Huddle** (*Hospital Bed Meeting*) under **Workspaces > Capacity** to see which units are short of beds by 2 pm.

---

## Ready Now: Radiology, Laboratory, Blood Bank, and Pharmacy Boards

### Blood Bank Readiness ("Needs action" first)
1. Open **Blood Bank Readiness** under **Workspaces > Laboratory**.
2. Review the summary tiles (**Cases shown**, **Required**, **Ready**, **Active MTP**) and filter by **Gate state**, **Product class**, **Service**, or **Room**, then select **Apply filters**.
3. With **Gate state** left on all cases, the page leads with **"Needs action"** (cases blocked on blood products, active MTP, or a required product whose readiness is unknown — reading *"No case is waiting on blood products."* when clear).
4. **Ready** cases and **No blood requirement** cases sit below as counted expandable groups so you only open them on demand. Choosing a specific **Gate state** filter shows every matching case in full.

### Reading Durations & Filter Labels Across Radiology, Lab & Pharmacy
- **Hours and minutes:** Order ages, lags, frozen-section timers, and time-to-start read as hours and minutes (for example, *"14 hr 22 min"*, *"12 hr 28 min lag"*, *"2 hr 15 min to start"*) rather than raw triple-digit minutes; chart axes remain in minutes.
- **Plain-word filter labels:** Priority, setting, report-state, and readiness filters read as plain words with clinical abbreviations upper-case — such as **"STAT"**, **"First dose"**, **"ED"**, **"OR gate"**, **"CT"**, **"MRI"**, **"IV"**, **"MTP"**, and **"BUD"**.
- **Ancillary Flow Boards & Worklists:** Use each department's Flow Board (**Imaging Flow Board**, **Laboratory Flow Board**, **Medication Flow Board**) to scan oldest open items and barrier counts, open the specialized worklists for full detail, and annotate barriers when you hold the ancillary barriers permission.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Monitor house-wide & ancillary alerts on the Cockpit & wall display** *(Cockpit)* | Are ED surges, high census, or turnaround breaches triggering alerts that need action now? | Your staff sign-in. Uses live hospital records (rehearsal environments label any demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Review & decide drafted operational actions** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are there drafted barrier or improvement recommendations waiting for human sign-off? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Ask Eddy for an ancillary bottleneck summary** *(Eddy dock in the top bar)* | Can Eddy summarize turnaround delays or draft a barrier or PDSA proposal? | Your staff sign-in; creating drafts needs the Eddy actions permission. Off unless your hospital has turned it on. | `screens pending redesign` |

### 2. Capacity
*Technical details: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Check Hospital Bed Meeting & Discharge Priorities** *(Global Huddle and Discharge Priorities — Workspaces > Capacity)* | Which units are short of beds by 2 pm, and which priority discharge patients have pending imaging, lab, or medication checks? | Your staff sign-in. Uses live hospital records (Discharge Priorities is an operational ranking, not a clinical assessment). | `Walkthrough ready (screenshots held)` |
| **Review unit ancillary wait estimates** *(Ancillary Services — Workspaces > Capacity)* | What per-unit ancillary turnaround estimates are shown on the capacity summary? | Your staff sign-in. Uses simulated per-unit wait-time estimates alongside live unit lists. | `screens pending redesign` |

### 6. Ancillary
*Technical details: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

#### Radiology & Diagnostic Imaging
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Imaging Flow Board** *(Imaging Flow Board — Workspaces > Radiology)* | Which modalities or priority tiers are approaching or breaching turnaround targets? | Your staff sign-in; patient detail needs the ancillary patient detail permission and barrier updates need the ancillary barriers permission. Uses live hospital records (durations in hours and minutes; plain-word filter labels like "STAT" and "ED"). | `Walkthrough ready (screenshots held)` |
| **Work the Radiology Order Worklist** *(Order Worklist — Workspaces > Radiology)* | Which exams need scheduling, transport, prep, or escalation to avoid turnaround breach? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled breach-risk planning model. | `Walkthrough ready (screenshots held)` |
| **Monitor Modality Utilization** *(Modality Utilization — Workspaces > Radiology)* | How heavily loaded are CT, MRI, Ultrasound, and X-ray scanners across the shift? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Track Reads & Critical Results** *(Reads & Results — Workspaces > Radiology)* | Which completed studies are awaiting radiologist interpretation or critical-finding handoff? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word report-state labels). | `Walkthrough ready (screenshots held)` |
| **Analyze Radiology TAT & IR Suite Utilization** *(Radiology TAT and IR Suite Utilization — Study > Analytics)* | Where are structural order-to-scan, scan-to-read, and Interventional Radiology bottlenecks? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

#### Clinical Laboratory & Blood Bank
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Laboratory Flow Board** *(Laboratory Flow Board — Workspaces > Laboratory)* | Which benches or STAT queues have collection, receipt, or verification backlogs? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live hospital records (durations in hours and minutes; plain-word labels like "STAT", "ED", "OR gate"). | `Walkthrough ready (screenshots held)` |
| **Track Specimens** *(Specimen Tracker — Workspaces > Laboratory)* | Where are delayed, hemolyzed, or unreceived specimens stalling? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready (screenshots held)` |
| **Prioritize Decision-Pending Lab Results** *(Decision-Pending Results — Workspaces > Laboratory)* | Which pending results are holding up clinical disposition or morning discharge readiness? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled morning-readiness planning model. | `Walkthrough ready (screenshots held)` |
| **Monitor Blood Bank Readiness** *(Blood Bank Readiness — Workspaces > Laboratory)* | Which surgical cases need blood action before start, and which are ready or have no blood requirement? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Leads with "Needs action" above expandable "Ready" and "No blood requirement" groups; durations in hours and minutes; plain-word filter labels. Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Monitor Anatomic Pathology Aging** *(AP Case Aging — Workspaces > Laboratory)* | Which pathology cases are aging past turnaround targets? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready (screenshots held)` |
| **Analyze Laboratory TAT** *(Laboratory TAT — Study > Analytics)* | How are collect-to-receive and receive-to-result turnaround percentiles trending? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

#### Inpatient Pharmacy
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run the Medication Flow Board** *(Medication Flow Board — Workspaces > Pharmacy)* | Where are order-verification, dispensing, or delivery queues backing up? | Your staff sign-in (ancillary patient detail and barriers permissions for detail and barrier updates). Uses live hospital records (durations in hours and minutes; plain-word labels like "STAT", "First dose", "ED"). | `Walkthrough ready (screenshots held)` |
| **Manage Discharge Med Readiness** *(Discharge Med Readiness — Workspaces > Pharmacy)* | Which patients slated for discharge need medication reconciliation or meds-to-beds completion? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready (screenshots held)` |
| **Monitor IV Room & Sterile Batches** *(IV Room & Batches — Workspaces > Pharmacy)* | Are sterile compounding batches on schedule and within sterile Beyond-Use Date limits? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready (screenshots held)` |
| **Manage Dispense & Delivery** *(Dispense & Delivery — Workspaces > Pharmacy)* | Which unit deliveries or cabinet restocks face stockout risk? | Your staff sign-in; patient detail needs the ancillary patient detail permission. Uses live records (durations in hours and minutes; plain-word labels) plus an optional labeled stockout forecast model. | `Walkthrough ready (screenshots held)` |
| **Audit Controlled Substances** *(Controlled Substances — Workspaces > Pharmacy)* | Are there open controlled-substance discrepancies or DEA audit exceptions? | Needs the controlled substances operations permission. Uses live hospital records (durations in hours and minutes; plain-word labels). | `Walkthrough ready (screenshots held)` |
| **Analyze Pharmacy TAT** *(Pharmacy TAT — Study > Analytics)* | How are verify-to-dispense and discharge-medication turnaround times trending? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

#### Environmental Services (Mobile-Only Reference)
| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **EVS bed cleaning turns** *(Hummingbird mobile app)* | How do Environmental Services staff receive, start, and finish room cleanings? | Handled in the Hummingbird mobile app with mobile staff permissions; outside desktop web scope. | `mobile app only` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Lead Process Improvement & PDSA Cycles** *(Bottlenecks, Process Analysis, Root Cause, Active Cycles, PDSA Cycles, and Library — Study > Improvement)* | How do we identify systemic bottlenecks, examine root causes, and run structured PDSA cycles? | Your staff sign-in. Uses live hospital records (Bottlenecks, Process Analysis, and Root Cause label demo examples in rehearsal mode; Process Analysis Statistics and Optimization tabs are planned). | `screens pending redesign` |
| **Explore Operations Intelligence & Patient-Flow Arena** *(Intelligence Hub, Process Intelligence, Opportunity Portfolio, Data Quality, and Patient-Flow Arena — Study > Analytics)* | Where do multi-department handoffs reveal process delays or conformance deviations? | Your staff sign-in. Uses live hospital records (Patient-Flow Arena and its AI copilot are off unless your hospital has turned them on). | `screens pending redesign` |

---

## Methods & Operational Notes

Ancillary boards track operational turnaround and safety compliance aligned with CAP/CLIA laboratory standards, ACR critical-finding communication parameters, AABB Blood Bank standards, USP `<797>` sterile compounding Beyond-Use Date rules, DEA controlled-substance recordkeeping (21 CFR Part 1304), the IHI Model for Improvement (PDSA), and object-centric process mining. Full citations are listed in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
