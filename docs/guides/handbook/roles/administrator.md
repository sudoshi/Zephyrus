# Administrator Handbook

**Who this guide is for:** System administrators, identity administrators, privilege administrators, facility administrators, cockpit policy stewards, AI governance stewards, compliance auditors, integration administrators/operators/approvers, data stewards, and care-pathway governance reviewers.  
**Scope:** Staff desktop web administration, access governance, hospital branding, enterprise topology, AI governance, care-pathway governance, and the integration control plane.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## Separation of Administrative Duties

Zephyrus divides administrative authority into focused least-privilege roles so no single account has to hold every sensitive control:

- **Identity, Privileges & Audit:** Separates day-to-day user lifecycle management from direct privilege grants and account purges, and keeps compliance auditing read-only. High-risk privilege and policy changes require step-up verification and two-person approval.
- **Enterprise & Facility Setup:** Manages organization/facility topology, staffing roster alignment, and **Hospital Branding**. The standard **Administrator** role includes enterprise setup (including roster import and Hospital Branding), the full integration control plane, and data stewardship/protection alongside administration, identity, cockpit policy, and AI governance.
- **Cockpit & AI Policy Stewards:** Govern Cockpit alert thresholds and AI provider/Eddy policies under two-person approval and step-up verification.
- **Interoperability & Data Stewardship:** Separates connector configuration, live operations, change approval, credential rotation, queue replay, and clinical payload protection.
- **Care Pathway Governance:** Separates source adoption, content authoring, evidence review, clinical approval, and catalog release (off unless your hospital has turned it on).

---

## Walkthroughs by Area

### Hospital Branding
**Where to find it:** User menu → **Administration > Hospital Branding**.
- **What you need:** Needs the **view enterprise setup** permission to view and preview; needs the **manage enterprise setup** permission to save or reset (every change is audited).
- **What you can set:** Configure branding for an entire **organization** or override a **single facility** with the **hospital display name**, **light-mode logo**, **dark-mode logo**, **compact mark**, and **one brand accent colour**.
- **Fixed visual boundaries:** Brand appears **only** in the **top-bar logo area**, the **sign-in card**, the **thin line under the top bar**, and the **marker under the current navigation section**. Branding never changes status colours, alerts, charts, buttons, focus rings, text contrast, or page backgrounds (branded printing is not part of Phase 2).
- **Status-colour safeguard & Reset:** An accent colour close to a status colour stays **in the logo only**. **Reset** returns the hospital or facility to the default Zephyrus appearance and is recorded in the audit log.

### Cockpit, Executive Brief, Decision Queue & Error Pages
- **Cockpit ("Needs action now") & Wall Display:** Opens with a ranked list of measures outside their target band (most serious first), showing measure, value and target, recorded owner (or **"Not recorded"**), and next steps (**open the domain**, **Acknowledge**, and **Draft** when Eddy is turned on; 5 rows + **"Show N more"**). Wall displays show the same list with **no controls**. Elapsed durations past a minute show hours and minutes only (for example, *"16 hr 23 min"*).
- **Executive Brief & Decision Queue** *(Study > Overview)*: Executive Brief summarizes **Situation**, **Recommended plan**, **Measured impact**, **Source lineage & trust**, and **Governance trace**. **Decision Queue** *(formerly Agent Inbox, also opened from **Waiting for a decision** on Cockpit)* shows **risk in words**, **owner**, and **waiting time**; select **"Review and decide"** to view evidence, then **Approve** or **Reject** (with optional reason).
- **Error Pages:** Access denied (403), page not found (404), expired session (419), too many requests (429), unexpected error (500), and maintenance (503) render self-contained light/dark pages with a direct way back (**"Go to the Command Center"**, or **"Sign in"** on an expired session).

### Identity, Roles, Governance & Audit
- **Administration Overview** *(Administration > Administration Overview)*: Displays **Effective operating boundary**, **Action queue**, quick links to all administration areas (including **AI Providers** and **Data Protection**), and **Recent accountability activity**.
- **User Management** *(Administration > User Management)*: Create and edit accounts, manage lifecycle and facility/unit scopes, or manage direct privileges. The role picker on **Create User** and **Edit User** lists **every configured role** in Zephyrus. Changing a role requires the **manage privileges** permission, step-up verification, and a change reason (audited); only a super administrator can assign the super administrator role, and routine profile edits keep an account's current role intact.
- **Roles & Capabilities** *(Administration > Roles & Capabilities)*: Read-only catalog opening collapsed with a sticky **"On this page"** section list and an expand-all control. Each role shows its capability count until opened, and the capability catalog groups capabilities by policy domain.
- **Cockpit Thresholds** *(Administration > Cockpit Thresholds)*: Opens with a sticky **"On this page"** jump list (*Key conflicts*, *Threshold policies*, *Pending changes*, plus *Proposed change* / *Version history* when active) and an expand-all button. Policies are grouped by domain and start collapsed (showing policy count and conflict count), expanding automatically when filtered, edited, or viewing version history. Preview, submit, independently approve/reject, and apply versioned changes under two-person approval and step-up verification.
- **Authentication Providers, User Audit & Access Reviews** *(Administration menu)*: **Authentication Providers** governs local passwords and enterprise OpenID Connect without exposing secrets; **User Audit** tracks logins, failed logins, and state-changing activity; **Quarterly Access Reviews** runs independent certification campaigns with frozen entitlement populations and exportable audit evidence.

### Platform Health, AI Governance, Enterprise Setup, Data Protection & Integrations
- **System Health** *(Administration > System Health)*: Append-only, freshness-aware **Observed components** and **Component evidence** (unknown is never shown as healthy); authorized operators can run diagnostics and acknowledge alerts.
- **AI Providers & Eddy Governance** *(opened from Administration Overview)*: Review **Provider profiles**, **Surface routing**, **Dry-run route simulation**, **Pending governed changes**, **Policy version ledger**, and **Provider readiness**; preview, approve/reject, and apply changes under two-person approval and step-up verification.
- **Enterprise Setup & Staffing Alignment** *(Administration > Enterprise Setup; Workspaces > Staffing > Staffing Alignment)*: **Enterprise Setup** covers **Readiness**, **Capability matrix**, **Transfer network**, **Facility spaces**, **Registry**, and **Import**; **Staffing Alignment Wizard** runs **Connect → Map fields → Preview → Review → Commit → Coverage**.
- **Data Protection & Integration Control Plane** *(Data Protection from Administration Overview; **Integrations** in top bar)*: **Data Protection** tracks **Authority and key posture**, **Encryption and backfill coverage**, **Operator action queue**, **Governed payload lifecycle and recovery**, and **Recent backfill evidence**. **Integrations** provides tabbed control over **Overview**, **SLOs & Health**, **Source Systems**, **FHIR R4 / SMART**, **HL7 v2 Interfaces**, **Transactional Apps**, **Mappings**, **Runs & Watermarks**, **Dead Letters**, **Outbound**, **Credentials**, and **Audit**.
- **Data Quality & Care Pathways** *(Study > Analytics > Data Quality; Workspaces > Care Pathways > Catalog Explorer)*: Monitor ingestion and timestamp anomalies on **Data Quality**. **Care Pathways Catalog Explorer** is an inactive reference catalog that is off unless your hospital has turned it on.

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Verify Cockpit & wall display operation** *(Cockpit)* | Are cockpit thresholds, "Needs action now" alerts, and wall-display mode working cleanly? | Your staff sign-in. Uses live hospital records (rehearsal environments label demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready` |
| **Verify Executive Brief** *(Executive Brief — Study > Overview)* | Is the daily leadership brief loading operational summaries and attribution cleanly? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |
| **Verify Decision Queue operation** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are pending decisions, evidence panels, and approve/reject governance controls operating as expected? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run Staffing Alignment Administration** *(Staffing Alignment — Workspaces > Staffing)* | How do we import canonical staff rosters and align staff roles to hospital units? | Needs the manage enterprise setup permission. Uses live hospital records. | `Walkthrough ready` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Govern the Care Pathways Catalog** *(Catalog Explorer — Workspaces > Care Pathways)* | How do authors, evidence reviewers, clinical approvers, and release managers inspect and govern care-pathway versions? | Needs the view care pathway catalog permission; authoring, evidence review, clinical sign-off, and activation each need their dedicated governance permission. Inactive reference catalog (clinical serving is planned). Off unless your hospital has turned it on. | `Off unless turned on` |
| **Monitor operational data quality** *(Data Quality — Study > Analytics)* | Are data feeds, timestamps, or operational tables showing quality anomalies? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready` |

### 9. Administration
*Technical details: [Capability Reference §9](../capability-reference.md#9-administration-and-integrations)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review Administration Overview** *(Administration > Administration Overview)* | What is our current readiness posture across identity, policies, system health, and integrations? | Needs the view administration permission. Uses live hospital records. | `Walkthrough ready` |
| **Manage Users, Lifecycle & Role Assignment** *(Administration > User Management)* | How do I create accounts, assign any configured role, update unit scopes, suspend or reactivate users, or approve direct privilege grants? | Needs the view administration permission plus view identity (to list), manage identity (for lifecycle and scopes), or manage privileges (for role changes, direct capability grants, and purge approval; only a super administrator can assign the super administrator role). Uses live hospital records. | `Walkthrough ready` |
| **Inspect Roles & Capabilities** *(Administration > Roles & Capabilities)* | Which capabilities belong to each staff and administrative role? | Needs the view administration and view authorization permissions. Opens collapsed with "On this page" jump list and expand-all control (read-only). Uses live configuration records. | `Walkthrough ready` |
| **Configure Authentication Providers** *(Administration > Authentication Providers)* | How are enterprise single sign-on providers registered, tested, and enabled? | Needs the view administration and view identity permissions. Single sign-on is off unless your hospital has turned it on. | `Walkthrough ready` |
| **Inspect the User Audit Log** *(Administration > User Audit)* | Who created, modified, granted privileges to, or reset an account or hospital branding profile, and when? | Needs the view administration and view audit permissions. Uses live audit records. | `Walkthrough ready` |
| **Run & Export Access Reviews** *(Administration > Access Reviews)* | How do we run periodic access certifications and export audit evidence? | Needs the view administration and view access reviews permissions; managing campaigns needs the manage access reviews permission. Uses live audit records. | `Walkthrough ready` |
| **Monitor System Health & Run Diagnostics** *(Administration > System Health)* | Are the database, queues, sidecars, and schedulers healthy, and how do we run diagnostics? | Needs the view administration and view system health permissions; running diagnostics or acknowledging alerts needs the run diagnostics permission. Uses live operational telemetry. | `Walkthrough ready` |
| **Govern Cockpit Thresholds** *(Administration > Cockpit Thresholds)* | How do we preview, request, approve, and apply changes to Cockpit alert thresholds? | Needs the view cockpit policy permission; making changes needs the manage cockpit policy permission (two-person approval and step-up verification). Opens collapsed by domain with "On this page" jump list and expand-all control. Uses live policy records. | `Walkthrough ready` |
| **Govern AI Providers & Eddy Policies** *(AI Providers — opened from Administration Overview)* | How do we configure local or cloud AI providers, test routing, inspect usage, and govern Eddy surfaces? | Needs the view AI governance permission to read and dry-run; changes need the manage AI governance permission (two-person approval and step-up verification). Eddy itself is off unless your hospital has turned it on. | `Walkthrough ready` |
| **Manage Enterprise Setup & Topology** *(Administration > Enterprise Setup)* | How do we configure organizations, facilities, units, and governed registry imports? | Needs the view enterprise setup permission to view; imports and changes need the manage enterprise setup permission. Uses live hospital records. | `Walkthrough ready` |
| **Configure Hospital Branding** *(Administration > Hospital Branding)* | How do we set a hospital's name, light/dark logos, compact mark, and bounded accent colour — or reset to Zephyrus default? | Needs the view enterprise setup permission to view and preview; saving or resetting needs the manage enterprise setup permission. Uses live audited branding profiles. | `Walkthrough ready` |
| **Inspect Data Protection Policy** *(Data Protection — opened from Administration Overview)* | How are clinical payload redaction, retention, and protection rules configured? | Needs the view administration and view integrations permissions. Uses live policy configuration. | `Walkthrough ready` |
| **Operate the Integration Control Plane** *(Integrations in the top bar)* | How do we monitor EHR/HL7/FHIR connectors, approve configuration changes, rotate credentials, or replay queues? | Needs the view integrations permission; configuration, live operations, change approval, credential rotation, destructive replay, outbound policy, and data stewardship each require their dedicated integration permission. Uses live integration records. | `Walkthrough ready` |

---

## Governance & Method References

Technical capability names, route tables, Eddy's 15 draft-only action types, and clinical/operational method citations (including Cockpit alert flap-damping, FDA clinical decision support human-in-the-loop guidance, and the inactive MS-DRG care pathway catalog) are maintained in [Capability Reference §§10–12](../capability-reference.md#10-authorization-capability-catalog-44-capabilities--3-ancillary-gates).
