# Ancillary Leads Handbook

**Covered Role Codes:** `radiologist`, `radiologic_technologist`, `ct_technologist`, `mri_technologist`, `sonographer`, `medical_laboratory_scientist`, `pharmacist`, `pharmacy_technician`, `pi_lead`, plus mobile-only `evs` cross-reference  
**Scope:** Staff desktop web application and ancillary department wall displays (excludes Hummingbird mobile — including EVS room-turn workflows — and Nightingale patient apps).  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Operational Cadence

Diagnostic Imaging, Clinical Laboratory & Blood Bank, Inpatient Pharmacy, and Process Improvement (PI) leads use Zephyrus to prevent ancillary turnaround times from becoming hidden discharge and ED bottlenecks. Each department works from a dedicated operational flow board, specialized worklists, SLA breach tracking, and Study-altitude turnaround analytics.

- **Key operational capabilities & gates:**
  - `viewAncillaryPatientDetail` — patient-level identifiers and clinical context on Radiology, Lab, and Pharmacy boards.
  - `manageAncillaryBarriers` — raising and resolving operational barriers on ancillary boards.
  - `viewControlledSubstanceOperations` — strictly required for `/pharmacy/controlled` (`PharmacyControlledRequest`).
  - `useEddyActions` — drafting operational barrier or PDSA recommendations when Eddy is enabled.
- **Mobile-only boundary (EVS):** Environmental Services (`evs`) bed-cleaning requests run on the native **Hummingbird** mobile app (`/api/evs/*`); there is no standalone desktop EVS board in Zephyrus web.

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Monitor house-wide operational posture** | Are ED surges, high census, or quality alerts driving elevated STAT ancillary demand? | `GET /dashboard`, `/ops/agent-inbox` | Authenticated staff | `recorded (demo fallback)` on Cockpit; `recorded` on Agent Inbox; flag: `none` | `screens pending redesign` |
| **Consult Eddy 2.0 Co-Pilot** | Can Eddy summarize active ancillary bottlenecks or draft a barrier/PDSA recommendation? | Global shell dock (`/api/eddy/*`) | Authenticated staff; drafts require `can:useEddyActions` | `recorded` (Offline Ops Core fallback); **`EDDY_ENABLED` (`disabled by default`)** | `screens pending redesign` |

### 2. Capacity
*Reference: [Capability Reference §2](../capability-reference.md#2-capacity-rtdc-flow-4d-and-virtual-rounds)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review discharge-blocking ancillary waits** | Which inpatient discharges are waiting on imaging, lab, or medication clearance? | `GET /rtdc/ancillary-services`, `/rtdc/global-huddle`, `/rtdc/predictions/discharge` | Authenticated staff | `recorded` (`/rtdc/ancillary-services` uses **`simulated`** per-unit wait times alongside live unit list); flag: `none` | `screens pending redesign` |

### 6. Ancillary
*Reference: [Capability Reference §6](../capability-reference.md#6-ancillary-radiology-laboratory-pharmacy-and-evs)*

#### Radiology & Diagnostic Imaging
| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run the Imaging Flow Board** | Which modalities or priority tiers are approaching or breaching turnaround SLAs? | `GET /radiology` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Work the Radiology Order Worklist** | Which exams need scheduling, transport, contrast/prep, or escalation to avoid SLA breach? | `GET /radiology/worklist` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded` + optional **`simulated`** breach-risk planning model (`config/radiology/breach_risk_model.json`, labeled); flag: `none` | `screens pending redesign` |
| **Monitor Modality Utilization** | How loaded are CT, MRI, Ultrasound, and X-ray scanners across the shift? | `GET /radiology/modality` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |
| **Track Reads & Critical Results** | Which completed studies are awaiting radiologist interpretation or critical-finding communication? | `GET /radiology/reads` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze Radiology TAT & IR Suite Utilization** *(Study altitude)* | Where are structural order-to-scan, scan-to-read, and Interventional Radiology utilization bottlenecks? | `GET /analytics/radiology-tat`, `/analytics/ir-utilization` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

#### Clinical Laboratory & Blood Bank
| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run the Laboratory Flow Board** | Which benches or STAT queues are experiencing collection, receipt, or verification backlogs? | `GET /lab` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Track Specimens in transit & processing** | Where are delayed, hemolyzed, or unreceived specimens stalling? | `GET /lab/specimens` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Prioritize Decision-Pending Lab Results** | Which pending lab results are gating clinical disposition or morning discharge readiness? | `GET /lab/pending-decisions` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` + optional **`simulated`** AM readiness model (`config/lab/am_readiness_model.json`, labeled); flag: `none` | `screens pending redesign` |
| **Monitor Blood Bank Readiness** | Are type-and-screen, crossmatch, and blood-product inventory targets ready for OR and ED demand? | `GET /lab/blood-bank` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Monitor Anatomic Pathology Aging** | Which pathology cases are aging past turnaround targets? | `GET /lab/anatomic-path` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze Laboratory TAT** *(Study altitude)* | How are collect-to-receive and receive-to-result turnaround percentiles trending? | `GET /analytics/lab-tat` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

#### Inpatient Pharmacy
| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run the Medication Flow Board** | Where are order-verification, dispensing, or delivery queues backing up? | `GET /pharmacy` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Manage Discharge Med Readiness** | Which patients slated for discharge need medication reconciliation or meds-to-beds completion? | `GET /pharmacy/discharge-meds` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Monitor IV Room & Sterile Batches** | Are sterile compounding batches on schedule and within USP `<797>` Beyond-Use Date (BUD) windows? | `GET /pharmacy/iv-room` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Manage Dispense & Delivery** | Which unit deliveries or automated dispensing cabinet restocks face stockout risk? | `GET /pharmacy/dispense` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` + optional **`simulated`** stockout forecast (`config/pharmacy/forecast_model.json`, labeled); flag: `none` | `screens pending redesign` |
| **Audit Controlled Substances** | Are there open controlled-substance discrepancies or DEA-tracked audit exceptions? | `GET /pharmacy/controlled` | `viewControlledSubstanceOperations` (enforced via `PharmacyControlledRequest`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Analyze Pharmacy TAT** *(Study altitude)* | How are verify-to-dispense and discharge-med turnaround times trending? | `GET /analytics/pharmacy-tat` | Authenticated staff | `recorded`; flag: `none` | `screens pending redesign` |

#### EVS Cross-Reference (Mobile-Only)
| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **EVS bed cleaning turns** | How do EVS staff receive, start, and complete room turnovers? | *Mobile-only* (Hummingbird app + `/api/evs/*`) | `mobileRead` / `mobileAct` | `recorded` — out of desktop web scope | `out of web scope` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Lead Process Improvement & PDSA Cycles** *(primary for `pi_lead` and ancillary leads)* | How do we identify systemic bottlenecks, run root-cause analyses, and manage active PDSA cycles? | `GET /improvement/bottlenecks`, `/improvement/process`, `/improvement/root-cause`, `/improvement/active`, `/improvement/opportunities`, `/improvement/library`, `/improvement/pdsa` | Authenticated staff | `recorded` (`recorded (demo fallback)` on Bottlenecks, Process, Root Cause; Process Statistics & Optimization tabs are `planned`); flag: `none` | `screens pending redesign` |
| **Explore Operations Intelligence & Patient-Flow Arena** | Where do multi-department process traces reveal handoff delays or conformance deviations? | `GET /analytics`, `/analytics/process-intelligence`, `/analytics/opportunities`, `/analytics/data-quality`, `/analytics/arena` | Authenticated staff | `recorded`; **`ARENA_ENABLED` (`disabled by default`)** (`ARENA_AI_ENABLED=false`) | `screens pending redesign` |

---

## Eddy 2.0 & Relevant Methods

- **Eddy 2.0 (`EDDY_ENABLED=false` by default):** Supports drafting `flag_barrier`, `propose_pdsa_cycle`, and `flag_pathway_deviation` proposals (`can:useEddyActions`), routed to `/ops/agent-inbox` for human approval. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Clinical & Operational Methods:** CAP/CLIA lab turnaround standards, ACR critical-finding communication parameters, AABB Blood Bank standards, USP `<797>` sterile compounding BUD rules, DEA 21 CFR Part 1304 controlled-substance recordkeeping, IHI Model for Improvement (PDSA), and OCEL 2.0 object-centric process mining (`ai_fitness_floor = 0.80`). Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
