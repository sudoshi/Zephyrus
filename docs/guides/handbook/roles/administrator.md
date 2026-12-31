# Administrator Handbook

**Who this guide is for:** System administrators, identity administrators, privilege administrators, facility administrators, cockpit policy stewards, AI governance stewards, compliance auditors, integration administrators/operators/approvers, data stewards, and care-pathway governance reviewers.  
**Scope:** Staff desktop web administration, access governance, hospital branding, enterprise topology, AI governance, care-pathway governance, and the integration control plane.  
**Status:** **Hospital Branding**, **User Management role assignment & Administrator scope**, and **Cockpit & Decision Queue** documented below *(screenshots held until remaining domains merge)*; remaining screens are **`screens pending redesign`**.  
**Related:** [Handbook Index](../README.md) · [Technical Capability Reference](../capability-reference.md) *(for routes, role codes, permissions, and feature flags)*

---

## Separation of Administrative Duties

Zephyrus divides administrative authority into focused least-privilege roles so no single account has to hold every sensitive control:

- **Identity, Privileges & Audit:** Separates day-to-day user lifecycle management from direct privilege grants and account purges, and keeps compliance auditing read-only. High-risk privilege and policy changes require step-up verification and two-person approval.
- **Enterprise & Facility Setup:** Manages organization/facility topology, staffing roster alignment, and **Hospital Branding**. The standard **Administrator** role now includes enterprise setup (including roster import and Hospital Branding), the full integration control plane, and data stewardship/protection alongside administration, identity, cockpit policy, and AI governance.
- **Cockpit & AI Policy Stewards:** Govern Cockpit alert thresholds and AI provider/Eddy policies under two-person approval and step-up verification.
- **Interoperability & Data Stewardship:** Separates connector configuration, live operations, change approval, credential rotation, queue replay, and clinical payload protection.
- **Care Pathway Governance:** Separates source adoption, content authoring, evidence review, clinical approval, and catalog release.

---

## Ready Now: Hospital Branding

**Where to find it:** Open the user menu and select **Administration > Hospital Branding** *(screenshots held until remaining domains merge)*.

**What you need:**
- **To view and preview branding:** Needs the **view enterprise setup** permission.
- **To save changes or reset to default:** Needs the **manage enterprise setup** permission. Every save and reset is recorded in the user audit trail.

**What you can configure:**
- Set branding for an entire **organization**, or create an override for a **single facility**.
- Configure the **hospital display name**, **light-mode logo**, **dark-mode logo**, **compact mark**, and **one brand accent colour**.
- Preview how your chosen accent colour behaves before saving.

**Strict visual boundaries (safety by design):**
- Your hospital brand appears **only** in four places:
  1. The **top-bar logo area**
  2. The **sign-in card**
  3. The **thin line under the top bar**
  4. The **marker under the current navigation section**
- Branding never changes clinical or operational status colours, alerts, charts, buttons, focus rings, text contrast, or page backgrounds.
- **Status-colour safeguard:** If the accent colour you choose is too close to a status colour (such as alert red, warning amber, or safe green), Zephyrus keeps that colour **in the logo only** and does not apply it to the header line or section marker.
- **Reset to default:** Using **Reset** returns the hospital or facility to the default Zephyrus appearance (the reset is audited and keeps prior files archived so a reset can be undone if needed).

---

## Ready Now: Cockpit and Decision Queue

*Screenshots held until remaining domains merge. Elapsed times past one minute show hours and minutes only (for example, "16 hr 23 min", never seconds).*

1. **Cockpit ("Needs action now"):** Opens with a ranked list of measures outside their target band (most serious first). Each row shows the **measure**, its **value and target**, the **recorded owner** (or **"Not recorded"**), and the next steps: **open the domain**, **Acknowledge** (takes ownership of an open alert), and **Draft** *(when Eddy is turned on)*. Five rows show initially; **"Show N more"** reveals the rest.
2. **Waiting for a decision:** Sits beside **Needs action now** on the desktop Cockpit and opens the decision queue.
3. **Decision Queue** *(Study > Overview, formerly Agent Inbox)*: Lists each pending item with **risk in words**, **owner**, and **waiting time**. Select **"Review and decide"** to view the supporting evidence, then choose **"Approve"** or **"Reject"** with an optional reason.
4. **Wall display:** Shows the same **Needs action now** list with **no controls**.

---

## Ready Now: User Role Assignment & Administrator Scope

**Where to find it:** Open the user menu and select **Administration > User Management**, then open **Create User** or edit an existing account.

1. **Assigning any configured role:** The role picker on both **Create User** and **Edit User** lists every configured clinical, operational, and administrative role in Zephyrus.
2. **Governance controls:** Changing an account's role requires the **manage privileges** permission, step-up verification, and a change reason, and every change is recorded in the user audit log.
3. **Super administrator boundary:** Only a super administrator can assign the super administrator role. When an identity administrator edits a user's profile without the manage privileges permission, the user's current role is preserved automatically.
4. **Administrator role scope:** Accounts holding the standard **Administrator** role can manage enterprise setup (including roster imports and Hospital Branding), operate and govern the integration control plane, and manage data protection and stewardship in addition to core administration, identity, cockpit thresholds, and AI governance.

### Error Pages & Getting Back Safely
When staff encounter an access denial (403), missing or disabled page (404), expired session (419), rate limit (429), unexpected error (500), or maintenance notice (503), Zephyrus shows a self-contained error page in the hospital's light or dark theme with a direct button back (**"Go to the Command Center"**, or **"Sign in"** when a session expires).

---

## Tasks by Domain

### 1. Cockpit
*Technical details: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Verify Cockpit & wall display operation** *(Cockpit)* | Are cockpit thresholds, "Needs action now" alerts, and wall-display mode working cleanly? | Your staff sign-in. Uses live hospital records (rehearsal environments label demo trend or scorecard fields). Wall display shows the same list with no controls. | `Walkthrough ready (screenshots held)` |
| **Verify Executive Brief** *(Executive Brief — Study > Overview)* | Is the daily leadership brief loading operational summaries and attribution cleanly? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |
| **Verify Decision Queue operation** *(Waiting for a decision on Cockpit; Decision Queue — Study > Overview, formerly Agent Inbox)* | Are pending decisions, evidence panels, and approve/reject governance controls operating as expected? | Your staff sign-in. Uses live hospital records. | `Walkthrough ready (screenshots held)` |

### 5. Transport and Staffing
*Technical details: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Run Staffing Alignment Administration** *(Staffing Alignment — Workspaces > Staffing)* | How do we import canonical staff rosters and align staff roles to hospital units? | Needs the manage enterprise setup permission. Uses live hospital records. | `screens pending redesign` |

### 8. Analysis and Improvement
*Technical details: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Govern the Care Pathways Catalog** *(Catalog Explorer — Workspaces > Care Pathways)* | How do authors, evidence reviewers, clinical approvers, and release managers inspect and govern care-pathway versions? | Needs the view care pathway catalog permission; authoring, evidence review, clinical sign-off, and activation each need their dedicated governance permission. Inactive reference catalog (clinical serving is planned). Off unless your hospital has turned it on. | `screens pending redesign` |
| **Monitor operational data quality** *(Data Quality — Study > Analytics)* | Are data feeds, timestamps, or operational tables showing quality anomalies? | Your staff sign-in. Uses live hospital records. | `screens pending redesign` |

### 9. Administration
*Technical details: [Capability Reference §9](../capability-reference.md#9-administration-and-integrations)*

| Task | Question It Answers | What You Need | Status |
|---|---|---|---|
| **Review Administration Overview** *(Administration > Administration Overview)* | What is our current readiness posture across identity, policies, system health, and integrations? | Needs the view administration permission. Uses live hospital records. | `screens pending redesign` |
| **Manage Users, Lifecycle & Role Assignment** *(Administration > User Management)* | How do I create accounts, assign any configured role, update unit scopes, suspend or reactivate users, or approve direct privilege grants? | Needs the view administration permission plus view identity (to list), manage identity (for lifecycle and scopes), or manage privileges (for role changes, direct capability grants, and purge approval; only a super administrator can assign the super administrator role). Uses live hospital records. | `Walkthrough ready (screenshots held)` |
| **Inspect Roles & Capabilities** *(Administration > Roles & Capabilities)* | Which capabilities belong to each staff and administrative role? | Needs the view administration and view authorization permissions. Uses live configuration records. | `screens pending redesign` |
| **Configure Authentication Providers** *(Administration > Authentication Providers)* | How are enterprise single sign-on providers registered, tested, and enabled? | Needs the view administration and view identity permissions. Single sign-on is off unless your hospital has turned it on. | `screens pending redesign` |
| **Inspect the User Audit Log** *(Administration > User Audit)* | Who created, modified, granted privileges to, or reset an account or hospital branding profile, and when? | Needs the view administration and view audit permissions. Uses live audit records. | `screens pending redesign` |
| **Run & Export Access Reviews** *(Administration > Access Reviews)* | How do we run periodic access certifications and export audit evidence? | Needs the view administration and view access reviews permissions; managing campaigns needs the manage access reviews permission. Uses live audit records. | `screens pending redesign` |
| **Monitor System Health & Run Diagnostics** *(Administration > System Health)* | Are the database, queues, sidecars, and schedulers healthy, and how do we run diagnostics? | Needs the view administration and view system health permissions; running diagnostics or acknowledging alerts needs the run diagnostics permission. Uses live operational telemetry. | `screens pending redesign` |
| **Govern Cockpit Thresholds** *(Administration > Cockpit Thresholds)* | How do we preview, request, approve, and apply changes to Cockpit alert thresholds? | Needs the view cockpit policy permission; making changes needs the manage cockpit policy permission (two-person approval and step-up verification). Uses live policy records. | `screens pending redesign` |
| **Govern AI Providers & Eddy Policies** *(AI Providers — opened from Administration Overview)* | How do we configure local or cloud AI providers, test routing, inspect usage, and govern Eddy surfaces? | Needs the view AI governance permission to read and dry-run; changes need the manage AI governance permission (two-person approval and step-up verification). Eddy itself is off unless your hospital has turned it on. | `screens pending redesign` |
| **Manage Enterprise Setup & Topology** *(Administration > Enterprise Setup)* | How do we configure organizations, facilities, units, and governed registry imports? | Needs the view enterprise setup permission to view; imports and changes need the manage enterprise setup permission. Uses live hospital records. | `screens pending redesign` |
| **Configure Hospital Branding** *(Administration > Hospital Branding)* | How do we set a hospital's name, light/dark logos, compact mark, and bounded accent colour — or reset to Zephyrus default? | Needs the view enterprise setup permission to view and preview; saving or resetting needs the manage enterprise setup permission. Uses live audited branding profiles. *(See detailed rules in Ready Now: Hospital Branding above.)* | `Walkthrough ready (screenshots held)` |
| **Inspect Data Protection Policy** *(Data Protection — opened from Administration Overview)* | How are clinical payload redaction, retention, and protection rules configured? | Needs the view administration and view integrations permissions. Uses live policy configuration. | `screens pending redesign` |
| **Operate the Integration Control Plane** *(Integrations in the top bar)* | How do we monitor EHR/HL7/FHIR connectors, approve configuration changes, rotate credentials, or replay queues? | Needs the view integrations permission; configuration, live operations, change approval, credential rotation, destructive replay, outbound policy, and data stewardship each require their dedicated integration permission. Uses live integration records. | `screens pending redesign` |

---

## Governance & Method References

Technical capability names, route tables, Eddy's 15 draft-only action types, and clinical/operational method citations (including Cockpit alert flap-damping, FDA clinical decision support human-in-the-loop guidance, and the inactive MS-DRG care pathway catalog) are maintained in [Capability Reference §§10–12](../capability-reference.md#10-authorization-capability-catalog-44-capabilities--3-ancillary-gates).
