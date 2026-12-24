# Staff page inventory
24 December 2026 · Part of [role-aware workspaces, section D](../plans/persona-glass-2026-12-23.md) · Branch `feature/persona-glass`

This lists all 99 pages the staff menu can link to: who serves each one, what it takes to open it, where its figures come from, what it shows when data is missing or old, and what can be changed from it. **Bold** marks a problem that is still open.

The controller and gate columns come from the registered routes and the menu's own list. An automated test (`NavigationRouteParityTest`) signs in as each role and switches six feature flags on and off to confirm that the menu and the server agree. The other columns come from reading the code, not from watching production.

## Decisions needed

**1. Who may change what.** Each area needs an owner's decision on which roles may make changes. That review is kept outside this public repository.

**2. Invented data that is not labeled.** Three places still show it: ambient signals in Patient Flow 4D, the regional facility list behind transfers, and transport requests made with "Create sample request". Each needs a label or removal.

**3. Home Hospital scores.** A missing vital sign adds nothing to the early warning score, so a patient with one normal reading can show "Low". The clinical owner should decide how many vitals a score requires.

## Pages

"None" under gate means the page adds no check beyond sign-in.

### Cockpit

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/dashboard` | CommandCenterController@index | None | Cached snapshot built from census, ED, OR, bed requests, staffing, transport, ancillary | Turns stale when a refresh fails and keeps the last figures. Unit and service views show their own failure | Approvals through `/api/ops` |
| `/ops/executive-brief` | OpsConsoleController@executiveBrief | None | Same census rows as the cockpit, plus staffing plans, `ops.*` | Shows when it was composed. An unrecorded source is a warning, not a zero. Failure has its own message | Opening the page composes a brief unless it was linked from the cockpit |
| `/ops/agent-inbox` | OpsConsoleController@agentInbox | None | `ops.recommendations`, `ops.actions`, `ops.approvals` | A failed load says counts are unavailable, not zero | Reading the list creates recommendations. Run agent |

### RTDC

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/rtdc/bed-tracking` | RTDCDashboardController@bedTracking | None | Beds, units, census, encounters, bed requests, ED visits | Unrecorded figures are a dash. No invented unit list | None |
| `/rtdc/patient-flow-navigator` | RTDCDashboardController@patientFlowNavigator | None | `flow_core.*`, barriers, transport, ambient signals | Shows event age. **Ambient signals are fixtures written on each read, and the page does not say so** | Exception note: needs the Arena and conformance flags and a flow lens |
| `/rtdc/virtual-rounds` | RTDCDashboardController@virtualRounds | flag `virtual_rounds` | Rounds tables | Shows "Census as of" | Checked per action by the rounds authorization service |
| `/rtdc/bed-placement` | RTDCDashboardController@bedPlacement | None | Bed requests, beds, units, encounters | Loading, failed and empty are separate | Placement decision (bed availability is rechecked) |
| `/rtdc/ancillary-services` | RTDCDashboardController@ancillaryServices | None | Unit names only. **Waits are simulated and labeled** | Empty and missing are separate. Links open the filtered queue | None |
| `/rtdc/global-huddle` | RTDCDashboardController@globalHuddle | None | `rtdc_predictions` | No predictions reads as unknown, not as enough capacity | None |
| `/rtdc/unit-huddle` | RTDCDashboardController@unitHuddle | None | `rtdc_predictions`, barriers, reconciliations | Loads saved values, and will not save over values it could not read | Capacity, demand, plan, resolve barrier |
| `/rtdc/service-huddle` | RTDCDashboardController@serviceHuddle | None | Encounters, units, beds, bed requests | "Not recorded" for missing fields. Demo mode names each simulated field | None |
| `/rtdc/predictions/demand` | RTDCDashboardController@demandForecast | None | `rtdc_predictions`, census | Shows the service date. An older date is used without a stale warning | None |
| `/rtdc/predictions/resources` | RTDCDashboardController@resourcePlanning | None | `rtdc_predictions`, staffing plans | Shows the service date. No demo advice | None |
| `/rtdc/predictions/discharge` | RTDCDashboardController@dischargePriorities | None | Encounters, units, census, barriers, ancillary readiness | Names the encounter, never an invented patient. Lists are capped and say so | None. Links to pharmacy, lab, imaging, transport and staffing keep the encounter or unit |
| `/rtdc/predictions/risk` | RTDCDashboardController@riskAssessment | None | Encounters, GMLOS references | "As of" is the time of reading, not of the data | None |
| `/rtdc/analytics/utilization` | RTDCDashboardController@utilization | None | Census, units | Missing census is a dash | None |
| `/rtdc/analytics/performance` | RTDCDashboardController@performance | None | Encounters, ED visits, bed requests, reconciliations | Has an empty state. **One missing metric can still read 0** | None |
| `/rtdc/analytics/resources` | RTDCDashboardController@resources | None | Staffing plans and requests, beds, census | No plan means unknown coverage | None |
| `/rtdc/analytics/trends` | RTDCDashboardController@trends | None | Reconciliations, census | Shows the source date range | None |

### Care pathways

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/care-pathways/catalog` | CarePathwayCatalogPageController@index | `viewCarePathwayCatalog`, flag `care_pathways_catalog` | `care_pathways.*` | Shows the source cutoff and an error message. Says so when no catalog is imported | None on this page |
| `/care-pathways/demo` | CarePathwayDemoPageController | flag `care_pathways_demo` | Invented scenario, labeled as such | If the catalog cannot be read, configured counts appear under "Real catalog" | None |

### Emergency

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/ed/operations/triage` | EDDashboardController@triage | None | `ed_visits` | A missing ESI stays missing. Demo mode names simulated fields | None |
| `/ed/operations/treatment` | EDDashboardController@treatment | None | `ed_visits`, imaging, lab and medication status | Same | None |
| `/ed/operations/resources` | EDDashboardController@resourceManagement | None | Census, ED visits, beds, `staffing_plans` | Staffing comes from the plan for the hour. Demo mode names simulated equipment | None |
| `/ed/analytics/flow` | EDDashboardController@flow | None | Same page and data as the Patient Flow 4D Navigator | Same | Same |
| `/ed/analytics/wait-time` | EDDashboardController@waitTime | None | `ed_visits`, last 24 hours | No median means not evaluated | None |
| `/ed/analytics/resources` | EDDashboardController@resources | None | `ed_visits`, census | Same | None |
| `/ed/predictions/arrival` | EDDashboardController@arrival | None | `ed_visits`, 30 days | No history, no forecast. **Days with no recorded arrival are left out of the average, so sparse history reads too high** | None |
| `/ed/predictions/acuity` | EDDashboardController@acuity | None | `ed_visits` | Same rule. States the number of visits used | None |
| `/ed/predictions/resources` | EDDashboardController@resourcePlanning | None | `ed_visits`, census, `staffing_plans` | Hours without a plan are not compared | None |

### Perioperative

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/operations/room-status` | RoomStatusController@index | None | `or_cases`, `or_logs`, rooms. **Simulated clock, labeled** | Source, missing, empty and failed are separate | None |
| `/operations/cases` | CaseManagementController@index | None | `or_cases`, lab, blood bank and frozen-section readiness | Source shown. Vitals, staff and blood loss are never filled in | None |
| `/operations/block-schedule` | BlockScheduleController@index | None | Block templates and utilization | Labels say what is counted: "Below 70% used", "90% or more used" | None |
| `/predictions/forecast` | UtilizationForecastController@index | None | `or_cases`, `case_metrics` | Little history is stated as such | None |
| `/predictions/demand` | DemandAnalysisController@index | None | `or_cases`, services | Has an empty state. Accuracy is labeled in-sample | None |
| `/predictions/resources` | ResourcePlanningController@index | None | `or_cases`, `or_logs`, providers | No staffing headcount is claimed | None |
| `/analytics/block-utilization` | BlockUtilizationController@index | None | `block_utilization`, `or_cases` | Dash when unrecorded. **Trend, Day of Week and Non-Prime tabs ignore the filters** | None |
| `/analytics/or-utilization` | ORUtilizationController@index | None | `or_cases`, `or_logs`, `case_metrics` | Dash when unrecorded | None |
| `/analytics/primetime-utilization` | PrimetimeUtilizationController@index | None | `or_cases`, `case_metrics`, `block_utilization` | Same. **Prime-time share still reads 0 without data in one calculation** | None |
| `/analytics/room-running` | RoomRunningController@index | None | `or_logs`, `or_cases` | Same. No prior-year line | None |
| `/analytics/turnover-times` | TurnoverTimesController@index | None | `case_metrics`, `or_cases`, `or_logs` | Same. Charts use recorded hours | None |

### Radiology, laboratory and pharmacy

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/radiology` | RadiologyController@index | None | Ancillary orders, `rad_exams`, scanners | Badge shows status and lag, and says when a refresh failed. An unknown scanner is created as operational | Barrier note: `manageAncillaryBarriers` |
| `/radiology/worklist` | RadiologyController@worklist | None | Orders, milestones, exams | Badge shows status and lag, and says when a refresh failed. An overdue order can read "0 min remaining" | Barrier note: same gate |
| `/radiology/modality` | RadiologyController@modality | None | Milestones, scanner models | Coverage badge only. **A failed refresh is not shown** | None |
| `/radiology/reads` | RadiologyController@reads | None | `rad_reads`, `rad_critical_results` | Badge shows status and lag, and says when a refresh failed | None |
| `/lab` | LabController@index | None | Orders, specimens, results, critical values | Badge shows status and lag, and says when a refresh failed | Barrier note: same gate |
| `/lab/specimens` | LabController@specimens | None | `lab_specimens`, results | Badge shows status and lag, and says when a refresh failed | None |
| `/lab/pending-decisions` | LabController@pendingDecisions | None | Orders, results, ED visits, OR cases | Badge shows status and lag, and says when a refresh failed | None |
| `/lab/blood-bank` | LabController@bloodBank | None | `bb_readiness`, `or_cases` | Badge shows status and lag, and says when a refresh failed | None |
| `/lab/anatomic-path` | LabController@anatomicPathology | None | `ap_cases`, `or_cases` | Badge shows status and lag, and says when a refresh failed | None |
| `/pharmacy` | PharmacyController@index | None | `rx_orders`, verifications, preparations, administrations | Badge shows status and lag, and says when a refresh failed | Barrier note: same gate |
| `/pharmacy/discharge-meds` | PharmacyController@dischargeMeds | None | `rx_discharge_queue`, encounters | Badge shows status and lag, and says when a refresh failed. Can be narrowed to one encounter | None |
| `/pharmacy/iv-room` | PharmacyController@ivRoom | None | `rx_preps`, `adc_transactions` | Badge shows status and lag, and says when a refresh failed | None |
| `/pharmacy/dispense` | PharmacyController@dispense | None | `rx_dispenses`, `adc_stations` | Badge shows status and lag, and says when a refresh failed. Forecasts are labeled | None |
| `/pharmacy/controlled` | PharmacyController@controlled | `view_controlled_substances` (request class) | `adc_transactions`, `adc_stations` | Badge shows status and lag, and says when a refresh failed | None |
| `/analytics/radiology-tat` | RadiologyTatController | None | Orders, reads, SLA definitions | Badge shows status and lag, and says when a refresh failed | None |
| `/analytics/lab-tat` | LabTatController | None | Orders, results, `ap_cases`, `bb_readiness` | Badge shows status and lag, and says when a refresh failed | None |
| `/analytics/pharmacy-tat` | PharmacyTatController | None | `rx_*` tables | Badge shows status and lag, and says when a refresh failed | None |
| `/analytics/ir-utilization` | IrSuiteController | None | `rad_exams`, orders | Badge shows status and lag, and says when a refresh failed | None |

### Transport and staffing

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/transport/requests` | TransportDashboardController@requests | None | `transport_requests` and events | Banner with last observed time and a synthetic label. Missing, empty and failed are separate | Create, assign, cancel and handoff each have a capability, rechecked in the service. **"Create sample request" is not marked as a sample** |
| `/transport/dispatch` | TransportDashboardController@dispatch | None | Same | Same | Assign, cancel, status: `manageTransportDispatch` or `progressTransportOperations` |
| `/transport/inpatient` | TransportDashboardController@inpatient | None | Same | Same | Same |
| `/transport/discharge` | TransportDashboardController@discharge | None | Same | Same. Can be narrowed to one encounter | Same |
| `/transport/ems` | TransportDashboardController@ems | None | Same | Same | Same |
| `/transport/care-transitions` | TransportDashboardController@careTransitions | None | Same | Same | Same |
| `/transport/transfers` | TransportDashboardController@transfers | None | `regional.*`. **Rewritten from a fixture on every read, with no label** | No observed time. Tiles read 0 while loading or failed | Accept or defer, simulate, agent draft |
| `/transport/resources` | TransportDashboardController@resources | None | **Fixed totals in `config/transport.php`** minus active assignments | Failure shown. The page does not say the totals are configured | None |
| `/transport/analytics` | TransportDashboardController@analytics | None | Seven days of events | Banner. **Avoidable bed-hours read 0 when no delay was recorded, and the cancellation caption reads 0% without requests** | None |
| `/staffing/administration` | DeploymentConsoleController@staffingWizard | `manageDeploymentConfig` | Uploaded roster | A failed coverage request keeps saying "Loading" | `manageDeploymentConfig` |

### Patient communications and Home Hospital

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/patient-communications` | PatientCommunicationController@index | `viewPatientCommunications`, flag `patient_communications` | Governed message store | Failure keeps items. Lost access clears the open thread, draft and pending action | Claim, reply, close, release, reassign: `respondPatientCommunications` |
| `/home/command` | HomeDashboardController@command | flag `home_hospital` | Home episodes, monitoring readings | No observed time on the page. **Missing vitals score 0, so a band can read "Low"** | None on the page. **Alert and escalation endpoints: sign-in and flag only** |
| `/home/census` | HomeDashboardController@census | flag `home_hospital` | Home slots and episodes | No observed time on the page. **Unknown occupancy reads 0%** | None |
| `/home/referrals` | HomeDashboardController@referrals | flag `home_hospital` | Referrals, encounters, ED visits | No observed time on the page. Failed writes show no message | Refer, advance, decline: **sign-in and flag only** |
| `/home/transitions` | HomeDashboardController@transitions | flag `home_hospital` | Transitions, transport requests | No observed time on the page | Checklist, handoff: **sign-in and flag only** |
| `/home/logistics` | HomeDashboardController@logistics | flag `home_hospital` | Visits, kits, addresses | No observed time on the page | None |

### Analytics hub

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/analytics` | AnalyticsController@index | None | Live `prod` tables | Unknown is never a pass. No invented queue | Reading writes data-quality findings |
| `/analytics/live` | AnalyticsController@live | None | Same | Same | Reading may write lineage rows |
| `/analytics/retrospective` | AnalyticsController@retrospective | None | ED visits, OR cases, block utilization, PDSA cycles | Dash when unrecorded | None |
| `/analytics/predictive` | AnalyticsController@predictive | None | `rtdc_predictions`, ED visits | Same. The surge figure is labeled a heuristic | None |
| `/analytics/process-intelligence` | AnalyticsController@processIntelligence | None | Live counts | Same | None |
| `/analytics/opportunities` | AnalyticsController@opportunities | None | Recommendation rules | Same. **"Confidence" values are typed constants** | Reading creates recommendations. Approve, assign, start, complete |
| `/analytics/workbench` | AnalyticsController@workbench | None | Simulation constants, intervention history | Labeled as simulation. Without a census the baseline reads 0 net beds | Reading saves a run. Promote |
| `/analytics/data-quality` | AnalyticsController@dataQuality | None | Checks on source tables | States how many records each check could evaluate | Reading writes findings |
| `/analytics/arena` | AnalyticsController@arena | flag `arena` | OCEL event log, `arena.*` | No sample review. Loading, none yet and failed are separate | Run review: **sign-in and flag only** |

### Improvement

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/improvement/bottlenecks` | DashboardController@bottlenecks | None | Encounters, OR cases, census, transport | No invented trends or sample bottlenecks. The resource panel is a demo-mode sample | None |
| `/improvement/process` | ProcessAnalysisController@index | None | **Sample files, demo mode only, labeled** | Otherwise "No process evidence is connected" | Own saved layout only |
| `/improvement/root-cause` | DashboardController@rootCause | None | **Samples, demo mode only, labeled** | Otherwise says that no findings are recorded | None. Can open a prefilled PDSA draft |
| `/improvement/active` | DashboardController@active | None | `pdsa_cycles` with status active | Missing and empty are separate | None |
| `/improvement/pdsa` | DashboardController@pdsaIndex | None | `pdsa_cycles` | Shows the recorded status and target date only | Create cycle. Saved only when the person submits |
| `/improvement/library` | DashboardController@library | None | Improvement library table | A missing table looks empty | None |

### Administration

| Page | Controller | Gate beyond sign-in | Source | Missing, stale or failed | Writes |
|---|---|---|---|---|---|
| `/admin` | AdminDashboardController | `viewAdministration` | Readiness checks | **A failed count can read 0 or "ready"** | None |
| `/admin/user-audit` | UserAuditController@index | `viewAdministration`, `viewUserAudit` | Audit ledger | Source times | None |
| `/admin/access-reviews` | AccessReviewController@index | `viewAdministration`, `viewAccessReviews` | Access reviews | Has an empty state | `manageAccessReviews` |
| `/admin/system-health` | SystemHealthController@index | `viewAdministration`, `viewSystemHealth` | Health probes | Expired probes become unknown | `runDiagnostics` |
| `/admin/roles-capabilities` | AuthorizationCatalogController | `viewAdministration`, `viewAuthorization` | `config/authorization.php` | Shows when it was generated | None |
| `/users` | UserController@index | `viewAdministration` | Users | Has an empty state | `manageIdentity`, `managePrivileges`, with step-up sign-in |
| `/admin/cockpit/thresholds` | CockpitPolicyController@index | `viewCockpitPolicy` | Policy versions | Has an empty state | Request, decide and apply are separate capabilities |
| `/admin/enterprise-setup` | DeploymentConsoleController@index | `viewDeploymentConsole` | Deployment records | **Tiles read 0 while loading or failed** | Its own capabilities |
| `/admin/auth-providers` | AuthProviderController@index | `viewAdministration`, `viewIdentity` | Provider settings | Missing diagnostics read 0 | Its own capabilities, with step-up sign-in |

## Pages outside the menu

- Five former dashboards (perioperative, emergency, RTDC, improvement, transport) redirect to the cockpit. Their old pages are kept as the rollback path and are covered by a test.
- Old links `/improvement/opportunities` and similar aliases still resolve.
- Bed cleaning has an API and mobile screens but no staff web page.
- `/design/components` and `/design/cards` are developer galleries, and do not show the forced password-change window.

## Known limits

- An account that must change its password is redirected at sign-in and blocked by a window on staff pages. The server does not refuse its other requests.
- The cockpit's 90-day trend lines are generated, not recorded.
- Diversion is shown in whole hours, so less than 30 minutes reads 0.
