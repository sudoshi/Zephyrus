# Administrator Handbook

**Covered Role Codes:** `super_admin`, `admin`, `superuser` (`super_user`), `identity_admin`, `privilege_admin`, `facility_admin`, `cockpit_policy_steward`, `ai_governance_steward`, `auditor`, `integration_admin`, `integration_operator`, `integration_approver`, `data_steward`, `care_pathway_author`, `care_pathway_evidence_reviewer`, `care_pathway_clinical_approver`, `care_pathway_release_manager`, `care_pathway_viewer`  
**Scope:** Staff desktop web application administration, security governance, enterprise topology, AI governance, care-pathway governance, and interoperability control plane.  
**Status:** Skeleton ready — **`screens pending redesign`** (step-by-step UI walkthroughs and screenshots are held until each domain's Phase 2 Aetheris screens merge).  
**Related:** [Handbook Index](../README.md) · [Staff Capability Reference](../capability-reference.md)

---

## Role Overview & Separation of Duties

Zephyrus separates administrative authority into least-privilege governance roles defined in `config/authorization.php` (44 `Capability` enum cases across 8 domains — see [Capability Reference §10](../capability-reference.md#10-authorization-capability-catalog-44-capabilities--3-ancillary-gates)):

- **Identity & Access (`identity_admin`, `privilege_admin`, `auditor`):** Separates user lifecycle/scoping (`manageIdentity`) from direct capability grants & purge approval (`managePrivileges`) and read-only compliance auditing (`viewAudit`, `viewAccessReviews`). High-risk mutations enforce step-up re-authentication and dual-control approval.
- **Enterprise & Facility Setup (`facility_admin`):** Configures hospital topology, unit registries, and staffing alignment imports (`viewEnterpriseSetup`, `manageEnterpriseSetup`, `manageFacilityAdministration`).
- **Operational & AI Policy Stewards (`cockpit_policy_steward`, `ai_governance_steward`):** Manage Cockpit alert thresholds (`manageCockpitPolicy`) and Eddy/AI provider & surface policies (`manageAiGovernance`) under dual-control + step-up protection.
- **Interoperability (`integration_admin`, `integration_operator`, `integration_approver`, `data_steward`):** Separates connector configuration, day-to-day operations, change approval, credential rotation, destructive replay, and clinical payload stewardship.
- **Care Pathway Governance (`care_pathway_*`):** Separates source adoption, content authoring, evidence review, clinical sign-off, and catalog activation (currently gated off; clinical serving is `planned`).

---

## Tasks by Domain (Approved Build Order)

### 1. Cockpit
*Reference: [Capability Reference §1](../capability-reference.md#1-cockpit-and-shared-shell)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Verify Command Cockpit & Agent Inbox behavior** | Are operational cockpit thresholds, wall-display mode, and approval workflows operating cleanly? | `GET /dashboard`, `/ops/executive-brief`, `/ops/agent-inbox` | Authenticated staff | `recorded (demo fallback)` on Cockpit; `recorded` on Brief/Inbox; flag: `none` | `screens pending redesign` |
| **Configure Hospital Co-Branding** *(Planned Phase 2)* | How will we set per-Organization and per-Facility logo, mark, and contrast-checked accent? | *Planned Phase 2* | *Planned (Admin capability)* | **`planned`** — restricted strictly to top-bar logo area, sign-in, thin header accent, active nav marker, and export headers; never alters status, alerts, charts, focus rings, or surfaces | `planned` |

### 5. Transport and Staffing
*Reference: [Capability Reference §5](../capability-reference.md#5-transport-and-staffing)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Run Staffing Alignment Administration** | How do we import canonical staff rosters and align staff roles to hospital units? | `GET /staffing/administration` | `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) | `recorded` (`StaffImportOrchestratorService`); flag: `none` | `screens pending redesign` |

### 8. Analysis and Improvement
*Reference: [Capability Reference §8](../capability-reference.md#8-analysis-and-improvement)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Govern the MS-DRG Care Pathways Catalog** | How do pathway authors, evidence reviewers, clinical approvers, and release managers inspect and govern catalog versions? | `GET /care-pathways/catalog`, `/care-pathways/catalog/{versionUuid}` | `can:viewCarePathwayCatalog` (workflow actions gated by `adoptCarePathwaySource`, `authorCarePathwayContent`, `reviewCarePathwayEvidence`, `approveCarePathwayClinical`, `activateCarePathwayCatalog`) | `recorded` — **inactive governance/reference catalog** (250 CMS MS-DRG v43.1 records, `clinical_signoff: 0`; live clinical serving **`planned`**); **`CARE_PATHWAYS_GOVERNANCE_ENABLED` (`disabled by default`)** | `screens pending redesign` |
| **Monitor operational data quality** | Are ingestion pipelines, clinical timestamps, or schema metrics reporting quality anomalies? | `GET /analytics/data-quality` | Authenticated staff | `recorded` (`DataQualityAgentService`); flag: `none` | `screens pending redesign` |

### 9. Administration
*Reference: [Capability Reference §9](../capability-reference.md#9-administration-and-integrations)*

| Task | Operational Question | Route | Required Permission | Data Origin & Flags | Walkthrough Status |
|---|---|---|---|---|---|
| **Review Administration Overview** | What is the current administrative readiness posture across identity, policies, health, and integrations? | `GET /admin` | `can:viewAdministration` | `recorded` (`AdminReadinessService`); flag: `none` | `screens pending redesign` |
| **Manage Users, Lifecycle & Direct Privileges** | How do I create users, edit scopes/roles, suspend/reactivate accounts, or issue dual-controlled privilege grants? | `GET /users`, `/users/create`, `/users/{user}/edit` | `can:viewAdministration` + `viewIdentity` (list) / `manageIdentity` (lifecycle & scopes) / `managePrivileges` (direct capability grants & purge approval) | `recorded` (`prod.users`, `auth.*`, `UserAuditRecorder`); flag: `none` | `screens pending redesign` |
| **Inspect Roles & Capabilities Catalog** | Which of the 44 capabilities and 31 canonical roles map to each staff function? | `GET /admin/roles-capabilities` | `can:viewAdministration` + `can:viewAuthorization` | `recorded` (`config/authorization.php`); flag: `none` | `screens pending redesign` |
| **Configure Authentication Providers (SSO/OIDC)** | How are enterprise OIDC/SSO providers registered, tested, and toggled? | `GET /admin/auth-providers` | `can:viewAdministration` + `can:viewIdentity` | `recorded` (`auth.providers`, `config/auth-drivers.php`); SSO sign-in gated by `OIDC_ENABLED` (`disabled by default`) | `screens pending redesign` |
| **Inspect the User Audit Log** | Who created, modified, granted privileges to, or purged an account, and when? | `GET /admin/user-audit` | `can:viewAdministration` + `can:viewUserAudit` (`Capability::ViewAudit`) | `recorded` (`audit.*`); flag: `none` | `screens pending redesign` |
| **Run & Export Access Reviews** | How do we conduct periodic access certification campaigns and export JSON/CSV audit evidence? | `GET /admin/access-reviews` | `can:viewAdministration` + `can:viewAccessReviews`; mutations require `can:manageAccessReviews` | `recorded`; flag: `none` | `screens pending redesign` |
| **Monitor System Health & Diagnostics** | Are PostgreSQL, queues, sidecars (Eddy/Arena), and schedulers healthy, and how do we run diagnostics? | `GET /admin/system-health`, `/admin/system-health/{component}` | `can:viewAdministration` + `can:viewSystemHealth`; diagnostics & acks require `can:runDiagnostics` | `recorded` (`SystemHealthService`); flag: `none` | `screens pending redesign` |
| **Govern Cockpit Alert Thresholds** | How do we preview, request, approve, and apply Cockpit alert and hysteresis threshold changes? | `GET /admin/cockpit/thresholds` | `can:viewCockpitPolicy`; mutations require `can:manageCockpitPolicy` (dual-control + step-up) | `recorded` (`ops.*` governed policy); flag: `none` | `screens pending redesign` |
| **Govern AI Providers & Eddy Surface Policies** *(linked from `/admin`)* | How do we configure local/cloud AI providers, run dry-run simulations, inspect the usage ledger, and govern Eddy surfaces? | `GET /admin/ai-providers` | `can:viewAiGovernance` (read + dry-run); mutations require `can:manageAiGovernance` (dual-control + step-up) | `recorded` (`eddy.*` profiles, policies, usage ledger); runtime Eddy gated by `EDDY_ENABLED` / `EDDY_ALLOW_CLOUD` (`disabled by default`) | `screens pending redesign` |
| **Manage Enterprise Setup & Topology** | How do we configure organizations, facilities, units, and governed registry imports? | `GET /admin/enterprise-setup` | `can:viewDeploymentConsole` (`Capability::ViewEnterpriseSetup`); imports require `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) | `recorded`; flag: `none` | `screens pending redesign` |
| **Inspect Data Protection & Clinical Payload Policy** *(linked from `/admin`)* | How are clinical payload redaction, retention, and protection rules configured? | `GET /admin/data-protection` | `can:viewAdministration` + `can:viewIntegrations` | `recorded` (`ClinicalPayloadProtectionService`, `config/clinical-payloads.php`); flag: `none` | `screens pending redesign` |
| **Operate the Integration Control Plane** | How do we monitor EHR/HL7/FHIR connectors, approve configuration changes, rotate credentials, or replay queues? | `GET /integrations` | `can:viewIntegrations`; mutations gated by `manageIntegrationConfiguration`, `operateIntegrations`, `approveIntegrationChanges`, `rotateIntegrationCredentials`, `executeDestructiveReplay`, `manageOutboundPolicy`, `manageDataStewardship` | `recorded` (`integrations.*`); flag: `none` | `screens pending redesign` |

---

## Governance & Method References

- **Authorization Catalog:** All 44 `Capability` enum cases and 3 ancillary gates are enumerated in [Capability Reference §10](../capability-reference.md#10-authorization-capability-catalog-44-capabilities--3-ancillary-gates).
- **Eddy 2.0 Governance:** Eddy runs disabled by default (`EDDY_ENABLED=false`, `EDDY_ALLOW_CLOUD=false`), routes all 15 draft actions through `ops:draft`, and never holds `ops:approve`. See [Capability Reference §11](../capability-reference.md#11-eddy-20-draft-only-action-catalog-15-actions).
- **Operational Methods:** Cockpit alert hysteresis (`open_holds=2`, `clear_holds=3`, `min_reconcile_interval=30s`, `ttl_hours=72h`), CMS MS-DRG v43.1 inactive catalog posture, and FDA CDS human-in-the-loop guidance. Full citations in [Capability Reference §12](../capability-reference.md#12-clinical--operational-methods-and-citations).
