# Zephyrus Staff Capability Reference

**Baseline Commit:** `ec235cd6` (`origin/main` — Phase 2 redesign complete)  
**Verification Status:** Every route, controller, page file, permission gate, and feature flag below is **code-traced statically** against merged `origin/main` (`ec235cd6`: `routes/web.php`, `routes/auth.php`, `app/Http/Controllers/`, `app/Authorization/Capability.php`, `app/Providers/AuthServiceProvider.php`, `config/authorization.php`, `resources/js/config/navigationConfig.ts`, and `resources/js/Pages/`). Phase 2 redesign is complete (`#137–#167`); all staff pages on `main` are final. See the paired [execution log](../../devlog/DEVLOG-staff-handbook-2026-12-30.md) for which screens have been browser-verified locally versus statically code-verified.  
**Product Scope:** Staff-facing desktop and wall-display web application. Native mobile apps (**Hummingbird**) and patient-facing apps (**Nightingale**) are separate products and noted only at explicit integration boundaries.

---

## How to Read This Reference

- **Route & Name:** Canonical HTTP method, URI, and Laravel route name from `routes/web.php` or `routes/auth.php`.
- **Controller & Page:** Exact controller class/method and Inertia page component rendered via `Inertia::render(...)`.
- **Required Permission:** Laravel Gate / `App\Authorization\Capability` enforced by route middleware or controller/FormRequest authorization. Entries marked `Authenticated staff` require a signed-in staff session (`SessionAuthMiddleware` / `auth`).
- **Data Origin:**
  - `recorded` — live PostgreSQL operational/clinical/governance tables (`prod.*`, `ops.*`, `eddy.*`, `arena.*`, `care_pathways.*`, `home.*`). *(In the rolling Summit Regional rehearsal environment, these tables hold synthetic hospital data — never real patient records.)*
  - `recorded (demo fallback)` — live tables when present, with disclosed demo fallback (`simulatedFields` + `SimulatedFieldsNote` or `provenance: 'demo'`) only under `DEMO_MODE=true`.
  - `simulated` — fixture adapter, simulated daytime clock, static configured capacity constants, or optional synthetic planning model.
  - `planned` — approved or stubbed surface not yet serving live operational data.
- **Feature Flag:** Server-side flag gating access (`none` = always on when authenticated). Disabled flags hide navigation items via `HandleInertiaRequests` and fail closed with HTTP 404.
- **Operational Duration Formatting & Chart Theme (#148, #153, #154, #159, #162):** Elapsed times across operational screens (`resources/js/lib/duration.ts`, including Emergency Triage/Treatment, Radiology, Laboratory, and Pharmacy ages/lags/timers) never show seconds past a minute and format as hours and minutes (e.g., `45 min`, `16 hr 23 min`, `12 days 8 hr`; only values under one minute show seconds, `12 sec`; chart axes stay in minutes). Every chart (including all 6 perioperative analysis pages via `chartTheme.js` / `chartTokens.ts` / `NivoThemeProvider.jsx`) inherits the active Zephyrus light/dark theme with a 12px text floor.
- **Self-Contained Error Pages (#152):** HTTP `403`, `404`, `419`, `429`, `500`, and `503` pages (`resources/views/errors/*.blade.php`) render in Zephyrus light/dark colors even when assets or sessions fail, offering `"Go to the Command Center"` (or `"Sign in"` on `419`).

---

## 1. Cockpit and Shared Shell

Core sign-in, executive/operations command cockpit, wall-display mode, operational brief, agent governance inbox, Eddy 2.0 Co-Pilot, and planned Phase 2 Hospital Co-Branding.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Sign In** | `GET /login` (`login`) | `Auth\AuthenticatedSessionController@create` | `Pages/Auth/Login.jsx` | Public (guest) | `recorded` (auth config) | Optional SSO button gated by `OIDC_ENABLED` (`false`) |
| **Account Registration** | `GET /register` (`register`) | `Auth\RegisteredUserController@create` | `Pages/Auth/Register.jsx` | Public (guest) | `recorded` (`prod.users`, temp password via Resend) | Disabled in SSO-only mode |
| **Forced Password Change** | `GET /change-password` (`password.change`) | `Auth\ChangePasswordController@show` | `Pages/Auth/ChangePassword.jsx` | Authenticated staff | `recorded` (`prod.users`) | `none` (enforced when `must_change_password = true`) |
| **User Profile** | `GET /profile` (`profile.edit`) | `ProfileController@edit` | `Pages/Profile/Edit.jsx` | Authenticated staff | `recorded` (`prod.users`) | `none` |
| **Command Cockpit** *(opens with "Needs action now" ranked list — 5 rows + "Show N more", Open domain, Acknowledge, and Draft when Eddy is on — beside "Waiting for a decision"; wall display `?display=wall` shows the same list with no controls; drill-downs `?drill=*`)* | `GET /dashboard` (`dashboard`) | `CommandCenterController@index` (`SnapshotBuilder`, `AttentionList`, `DecisionsPanel`) | `Pages/Dashboard/CommandCenter.tsx` | Authenticated staff | `recorded (demo fallback)` — live `ops.*`/`prod.*` snapshots; 90-day sparklines generated until snapshot depth matures; `okr.hcahps` & absent OKR domains carry `provenance: 'demo'` | `none` *(merged in #141; `COCKPIT_OVERVIEW_ENABLED=true`, `COCKPIT_OVERVIEW_REDIRECTS=true`)* |
| **Executive Brief** | `GET /ops/executive-brief` (`ops.executive-brief`) | `Ops\OpsConsoleController@executiveBrief` | `Pages/Ops/ExecutiveBrief.tsx` | Authenticated staff | `recorded` (`ops.*` briefs, recommendations, attribution) | `none` |
| **Decision Queue** *(formerly Agent Inbox; Study > Overview — lists waiting items with risk in words, owner, and waiting time; "Review and decide" shows evidence, then Approve or Reject with optional reason; plus "Approved and in progress" and "Governed agents")* | `GET /ops/agent-inbox` (`ops.agent-inbox`) | `Ops\OpsConsoleController@agentInbox` (`DecisionQueue`) | `Pages/Ops/AgentInbox.tsx` | Authenticated staff (approve/reject mutations governed by human web session & tier rules) | `recorded` (`ops.recommendations`, `ops.actions`, `ops.approvals`) | `none` *(merged in #141)* |
| **Eddy 2.0 AI Co-Pilot** *(slide-over dock, Live Context Rail, `/huddle`, Shift Playbooks, voice)* | Mounted globally in shell (`POST /api/eddy/*`) | `Api\Eddy\{EddyChat,EddyAction,EddyTool,EddyVoice}Controller` | `Components/Eddy/*` (overlay, not a standalone page) | Authenticated staff; draft actions require `can:useEddyActions` | `recorded` (live context/sources); deterministic Offline Ops Core fallback when model service is unavailable | **`EDDY_ENABLED` (`false`)**; `EDDY_ALLOW_CLOUD` (`false`); `EDDY_PUSH_ENABLED` (`false`); `EDDY_EMBEDDINGS_ENABLED` (`false`); `EDDY_VOICE_ENABLED` (`true` when Eddy is on) |
| **Hospital Branding** *(organization & per-facility name, light/dark logos, compact mark, and bounded accent colour)* | `GET /admin/branding` (`admin.branding`) | `Admin\BrandingController@index` *(see §9)* | `Pages/Admin/Branding.tsx` | `can:viewDeploymentConsole` to view/preview; `can:manageDeploymentConfig` to save/reset | `recorded` (`brand_profiles`, audited) | `none` *(merged in #140)* — brand renders only in top-bar logo area, sign-in card, line under top bar, and active section marker; accent close to a status colour stays in logo only; reset returns Zephyrus default |

*(Legacy bookmarks `/dashboard/{rtdc,perioperative,emergency,improvement,transport}` redirect into `/dashboard?drill={rtdc,periop,ed,quality,flow}` while `COCKPIT_OVERVIEW_REDIRECTS=true`.)*

---

## 2. Capacity (RTDC, Flow 4D, and Virtual Rounds)

Real-Time Demand & Capacity operations, huddles, bed placement, 4D patient-flow navigator, virtual rounds, capacity predictions, and capacity trends.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Bed Tracking Board** | `GET /rtdc/bed-tracking` (`rtdc.bed-tracking`) | `RTDCDashboardController@bedTracking` | `Pages/RTDC/BedTracking.tsx` | Authenticated staff | `recorded` (`BedTrackingService`, `HouseCensusService`) | `none` |
| **Bed Placement** *(Waiting for a bed longest wait first → Safe beds ranked with fit factors, "Assign this bed" / "None of these fit", and excluded-bed reasons; merged in #143)* | `GET /rtdc/bed-placement` (`rtdc.bed-placement`) | `RTDCDashboardController@bedPlacement` | `Pages/RTDC/BedPlacement.tsx` | Authenticated staff | `recorded` (`BedPlacementService`, `AcuityService`, `HeuristicBedAssignmentOptimizer`, `BedFeasibility`) | `none` |
| **Patient Flow 4D Navigator** | `GET /rtdc/patient-flow-navigator` (`rtdc.patient-flow-navigator`) | `RTDCDashboardController@patientFlowNavigator` | `Pages/RTDC/PatientFlowNavigator.tsx` | Authenticated staff (patient-level dots & journey endpoints additionally gated by flow lens) | `recorded` + **`simulated`** (ambient signals use `FixtureAmbientSignalAdapter`; optional demo barrier overlay `PatientFlowDemoBarrierScenario` labeled `synthetic_demo`) | Base screen: `none`; Conformance overlay: **`ARENA_ENABLED` + `FLOW4D_CONFORMANCE_ENABLED` (`false`)**; Pathway progress: **`FLOW4D_PATHWAY_PROGRESS_ENABLED` + `CARE_PATHWAYS_ASSIGNMENT_ENABLED` (`false`)** |
| **Virtual Rounds Board** | `GET /rtdc/virtual-rounds` (`rtdc.virtual-rounds`) | `RTDCDashboardController@virtualRounds` | `Pages/RTDC/VirtualRounds.tsx` | Authenticated staff | `recorded` (`Rounds\Round*Service`) | **`VIRTUAL_ROUNDS_ENABLED` (`false`)** (plus 5 sub-flags default `false`) |
| **RTDC Ancillary Services** | `GET /rtdc/ancillary-services` (`rtdc.ancillary-services`) | `RTDCDashboardController@ancillaryServices` | `Pages/RTDC/AncillaryServices.jsx` | Authenticated staff | `recorded` unit list + **`simulated`** per-unit wait times (`AncillaryServicesService`, plus legacy `@/mock-data/rtdc` import) | `none` |
| **Global Huddle (Hospital Bed Meeting)** *(System roll-up Net Bed Need / Beds short across units, optional Home decant when enabled, Unit bed need table with short units first; merged in #143)* | `GET /rtdc/global-huddle` (`rtdc.global-huddle`) | `RTDCDashboardController@globalHuddle` | `Pages/RTDC/GlobalHuddle.tsx` | Authenticated staff | `recorded` (`ReconciliationService`, `HouseCensusService`, `HuddleService`, `BarrierService`) | `none` (Home decant section appears only when `HOME_HOSPITAL_ENABLED=true`) |
| **Unit Huddle** *(3-step by-2pm discharge/admission entry + "Step 3: Compute bed-need", live census, reliability tile, and Barriers to discharge with "Mark resolved"; merged in #143)* | `GET /rtdc/unit-huddle` (`rtdc.unit-huddle`) | `RTDCDashboardController@unitHuddle` | `Pages/RTDC/UnitHuddle.tsx` | Authenticated staff | `recorded` (`BarrierService`, `AcuityService`, `ReconciliationService`) | `none` |
| **Service Huddle** *(Unit Metrics, Care Setting, Workload cards, unit/service filters beside heading, encounter table, and optional labeled synthetic lab readiness forecast; merged in #143)* | `GET /rtdc/service-huddle` (`rtdc.service-huddle`) | `RTDCDashboardController@serviceHuddle` | `Pages/RTDC/ServiceHuddle.tsx` | Authenticated staff | `recorded (demo fallback)` + optional `simulated` AM lab readiness forecast (`SimulatedFieldsNote`) | `none` |
| **RTDC Demand Forecast** | `GET /rtdc/predictions/demand` (`rtdc.predictions.demand`) | `RTDCDashboardController@demandForecast` | `Pages/RTDC/Predictions/DemandForecast.jsx` | Authenticated staff | `recorded` (`Rtdc\DemandForecastService`) | `none` |
| **RTDC Resource Planning** | `GET /rtdc/predictions/resources` (`rtdc.predictions.resources`) | `RTDCDashboardController@resourcePlanning` | `Pages/RTDC/Predictions/ResourcePlanning.jsx` | Authenticated staff | `recorded` (`Rtdc\ResourcePlanningAnalyticsService`) | `none` |
| **Discharge Priorities** *(Priority 1–4 tier selector opening on most urgent non-empty tier, Hospital/Service/Unit filters, stay vs. expected stay, ancillary readiness vector, transport/staffing links; merged in #143)* | `GET /rtdc/predictions/discharge` (`rtdc.predictions.discharge`) | `RTDCDashboardController@dischargePriorities` | `Pages/RTDC/DischargePriorities.tsx` | Authenticated staff | `recorded` (`Rtdc\DischargePrioritiesService` — estimated operational ranking, not a clinical assessment) | `none` |
| **Risk Assessment** | `GET /rtdc/predictions/risk` (`rtdc.predictions.risk`) | `RTDCDashboardController@riskAssessment` | `Pages/RTDC/Predictions/RiskAssessment.tsx` | Authenticated staff | `recorded` (`Rtdc\RiskAssessmentService` — operational proxy, not validated clinical readmission score) | `none` |
| **RTDC Utilization Trends** *(Study altitude)* | `GET /rtdc/analytics/utilization` (`rtdc.analytics.utilization`) | `RTDCDashboardController@utilization` | `Pages/RTDC/Analytics/Utilization.jsx` | Authenticated staff | `recorded` (`Rtdc\UtilizationAnalyticsService`) | `none` |
| **RTDC Performance Trends** *(Study altitude)* | `GET /rtdc/analytics/performance` (`rtdc.analytics.performance`) | `RTDCDashboardController@performance` | `Pages/RTDC/Analytics/Performance.jsx` | Authenticated staff | `recorded` (`Rtdc\PerformanceAnalyticsService`) | `none` |
| **RTDC Resource Analytics** *(Study altitude)* | `GET /rtdc/analytics/resources` (`rtdc.analytics.resources`) | `RTDCDashboardController@resources` | `Pages/RTDC/Analytics/Resources.jsx` | Authenticated staff | `recorded` (`Rtdc\ResourceAnalyticsService`) | `none` |
| **RTDC Trends** *(Study altitude)* | `GET /rtdc/analytics/trends` (`rtdc.analytics.trends`) | `RTDCDashboardController@trends` | `Pages/RTDC/Analytics/Trends.jsx` | Authenticated staff | `recorded` (`Rtdc\TrendsAnalyticsService`) | `none` |

---

## 3. Perioperative

Operating room live status, block scheduling, case management, perioperative predictions, and surgical performance deep-dives.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **OR Room Status** *(grouped into Running over / In progress / Open rooms with status filter, Refresh, next-case preview, and idle rooms folded into one line; cancelled cases `CANC` excluded; merged in #145, #151, #155)* | `GET /operations/room-status` (`operations.room-status`) | `Operations\RoomStatusController@index` (`RoomStatusService`, `PerioperativeClock`) | `Pages/Operations/RoomStatus.tsx` | Authenticated staff | `recorded` + **`simulated`** (labelled simulation replayed against the time of day on one shared perioperative clock; cases without recorded room times replay from schedule and show `"Procedure not recorded"`; cancelled cases are never shown or replayed) | `none` |
| **Block Schedule** *(leads with "Blocks to review" for holders with days below 70% used, single-holder room labels, Upcoming vs. Not recorded cells; merged in #145)* | `GET /operations/block-schedule` (`operations.block-schedule`) | `Operations\BlockScheduleController@index` (`BlockScheduleService`) | `Pages/Operations/BlockSchedule.tsx` | Authenticated staff | `recorded` (`prod.block_templates`, `prod.or_cases`) | `none` |
| **Case Management** *(shares perioperative clock with Room Status; "Cases today" opens on "In room" with counted phase filters "Not yet in room / In room / Out of room / All"; cancelled cases `CANC` excluded; merged in #145, #151, #155)* | `GET /operations/cases` (`operations.cases`) | `Operations\CaseManagementController@index` (`CaseManagementService`, `PerioperativeClock`) | `Pages/Operations/CaseManagement.jsx` | Authenticated staff; OR case write endpoints require `can:writeOrCases` | `recorded` + **`simulated`** (`prod.or_cases`, `prod.or_logs`, labelled simulation replayed against time of day; unlogged cases replay from schedule; cancelled cases are never shown or replayed) | `none` |
| **OR Utilization Forecast** *(shows 95% "Prediction Range" interval instead of a confidence score, pts vs. last recorded month, trend-based bottleneck risk, and "Prediction intervals" table; merged in #149, #160)* | `GET /predictions/forecast` (`predictions.forecast`) | `Predictions\UtilizationForecastController@index` | `Pages/Predictions/UtilizationForecast.tsx` | Authenticated staff | `recorded` (`Predictions\UtilizationForecastService`) | `none` |
| **OR Demand Analysis** *(Demand outlook tiles, Volume forecast with 95% band, "Seasonal patterns" table replacing empty chart, Growth by service bar chart; dead filters removed; merged in #161)* | `GET /predictions/demand` (`predictions.demand`) | `Predictions\DemandAnalysisController@index` | `Pages/Predictions/DemandAnalysis.tsx` | Authenticated staff | `recorded` (`Predictions\DemandAnalysisService`) | `none` |
| **OR Resource Planning** *(renamed in #145; Resource outlook tiles with "—" when no case history, Realized vs projected OR-hours chart, "Room capacity outlook" table replacing empty chart, Projected staff & rooms bar chart; dead filters removed; merged in #160)* | `GET /predictions/resources` (`predictions.resources`) | `Predictions\ResourcePlanningController@index` | `Pages/Predictions/ResourcePlanning.tsx` | Authenticated staff | `recorded` (`Predictions\ResourcePlanningService`) | `none` |
| **Block Utilization** *(Study altitude; light/dark chart theme #159)* | `GET /analytics/block-utilization` (`analytics.block-utilization`) | `Analytics\BlockUtilizationController@index` | `Pages/Analytics/BlockUtilization.jsx` | Authenticated staff | `recorded` (`Analytics\BlockUtilizationService`) | `none` |
| **OR Utilization** *(Study altitude; flattened overview cards without nested frames, single-bar Room Utilization per 10h core day highest first, 0–100 trend scale, light/dark chart theme; merged in #159)* | `GET /analytics/or-utilization` (`analytics.or-utilization`) | `Analytics\ORUtilizationController@index` | `Pages/Analytics/ORUtilization.jsx` | Authenticated staff | `recorded` (`Analytics\OrUtilizationService`) | `none` |
| **Primetime Utilization** *(Study altitude)* | `GET /analytics/primetime-utilization` (`analytics.primetime-utilization`) | `Analytics\PrimetimeUtilizationController@index` | `Pages/Analytics/PrimetimeUtilization.jsx` | Authenticated staff | `recorded` (`Analytics\PrimetimeUtilizationService`) | `none` |
| **Room Running** *(Study altitude)* | `GET /analytics/room-running` (`analytics.room-running`) | `Analytics\RoomRunningController@index` | `Pages/Analytics/RoomRunning.jsx` | Authenticated staff | `recorded` (`Analytics\RoomRunningService`) | `none` |
| **Turnover Times** *(Study altitude)* | `GET /analytics/turnover-times` (`analytics.turnover-times`) | `Analytics\TurnoverTimesController@index` | `Pages/Analytics/TurnoverTimes.jsx` | Authenticated staff | `recorded` (`Analytics\TurnoverTimesService`) | `none` |

---

## 4. Emergency

Emergency Department live operations (triage, treatment, resources, 4D flow), ED predictions, and ED retrospective analytics.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **ED Triage Board** *(Triage Queue opens on "Waiting" ordered by acuity then longest wait in hours & minutes, with counted views "Waiting / In treatment / All"; merged in #147, #162)* | `GET /ed/operations/triage` (`ed.operations.triage`) | `EDDashboardController@triage` | `Pages/ED/Operations/Triage.tsx` | Authenticated staff | `recorded (demo fallback)` (`Ed\TriageService`, `NedocsService`; unrecorded fields filled only in `DEMO_MODE` with `SimulatedFieldsNote`) | `none` |
| **ED Treatment** *(Active Treatment Board opens on "Needs action" — disposition set or fresh imaging/lab/medication blocker — with counted views "Needs action / No blocker / All" and durations in hours & minutes; merged in #147, #162)* | `GET /ed/operations/treatment` (`ed.operations.treatment`) | `EDDashboardController@treatment` | `Pages/ED/Operations/Treatment.tsx` | Authenticated staff | `recorded (demo fallback)` (`Ed\TreatmentService`) | `none` |
| **ED Resource Management** *(Capacity overview tiles sharing one occupied count with care-area rows, Nurse Coverage "—" when no shift plan is recorded and covered staff non-critical, Resource Inventory grouped by Rooms & Beds / Staffing / Equipment, Capacity vs Demand chart & Boarding tile; merged in #157, #162, #164)* | `GET /ed/operations/resources` (`ed.operations.resources`) | `EDDashboardController@resourceManagement` | `Pages/ED/Operations/Resources.tsx` | Authenticated staff | `recorded (demo fallback)` (`Ed\ResourceManagementService`) | `none` |
| **ED Patient Flow (4D)** | `GET /ed/analytics/flow` (`ed.analytics.flow`) | `EDDashboardController@flow` | `Pages/RTDC/PatientFlowNavigator.tsx` | Authenticated staff (patient-level dots gated by flow lens) | `recorded` + **`simulated`** ambient signals (`FixtureAmbientSignalAdapter`) | Base screen: `none`; overlays gated as in §2 |
| **ED Arrival Prediction** | `GET /ed/predictions/arrival` (`ed.predictions.arrival`) | `EDDashboardController@arrival` | `Pages/ED/Predictions/Arrival.jsx` | Authenticated staff | `recorded` (`Ed\ArrivalPredictionService`) | `none` |
| **ED Acuity Prediction** | `GET /ed/predictions/acuity` (`ed.predictions.acuity`) | `EDDashboardController@acuity` | `Pages/ED/Predictions/Acuity.jsx` | Authenticated staff | `recorded` (`Ed\AcuityPredictionService`) | `none` |
| **ED Resource Optimization** | `GET /ed/predictions/resources` (`ed.predictions.resources`) | `EDDashboardController@resourcePlanning` | `Pages/ED/Predictions/Resources.jsx` | Authenticated staff | `recorded` (`Ed\ResourceOptimizationService`) | `none` |
| **ED Wait Time Analytics** *(Study altitude)* | `GET /ed/analytics/wait-time` (`ed.analytics.wait-time`) | `EDDashboardController@waitTime` | `Pages/ED/Analytics/WaitTime.jsx` | Authenticated staff | `recorded` (`Ed\WaitTimeService`) | `none` |
| **ED Resource Analytics** *(Study altitude)* | `GET /ed/analytics/resources` (`ed.analytics.resources`) | `EDDashboardController@resources` | `Pages/ED/Analytics/Resources.jsx` | Authenticated staff | `recorded` (`Ed\ResourceAnalyticsService`) | `none` |

---

## 5. Transport and Staffing

Intrahospital transport requests, dispatch, inter-facility transfers, discharge/EMS/care-transitions coordination, transport resources, staffing office, and staffing alignment administration.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Transport Requests** *(next forward verb first; stopping outcomes behind "Stop or escalate" disclosure; empty real feeds never offer sample creation; merged in #150)* | `GET /transport/requests` (`transport.requests`) | `Transport\TransportDashboardController@requests` | `Pages/Transport/Requests.tsx` | Authenticated staff; write mutations require `can:requestTransportOperations` | `recorded` (`Create sample request (demo)` button shown only on synthetic demonstration source) | `none` |
| **Transport Dispatch** *(next step verbs — Dispatch, Start en route, Complete — first; Cancel/Fail/Escalate/Patient not ready behind "Stop or escalate"; merged in #150)* | `GET /transport/dispatch` (`transport.dispatch`) | `Transport\TransportDashboardController@dispatch` | `Pages/Transport/Dispatch.tsx` | Authenticated staff; dispatch mutations require `can:manageTransportDispatch`; job progression requires `can:progressTransportOperations` | `recorded` (`TransportOperationsService`, `TransportLifecycleService`) | `none` |
| **Inpatient Transport** *(merged in #150)* | `GET /transport/inpatient` (`transport.inpatient`) | `Transport\TransportDashboardController@inpatient` | `Pages/Transport/Inpatient.tsx` | Authenticated staff (mutations gated by transport capabilities) | `recorded` | `none` |
| **Inter-Facility Transfers** *(Regional Transfer Optimization explicitly labelled demonstration network; merged in #150)* | `GET /transport/transfers` (`transport.transfers`) | `Transport\TransportDashboardController@transfers` | `Pages/Transport/Transfers.tsx` | Authenticated staff (mutations gated by transport capabilities) | **`simulated`** (regional facility network, open beds, and scores are explicitly disclosed seeded demonstration examples via `RegionalTransferService` / `phase8-network-v1`) | `none` |
| **Discharge Transport** *(merged in #150)* | `GET /transport/discharge` (`transport.discharge`) | `Transport\TransportDashboardController@discharge` | `Pages/Transport/Discharge.tsx` | Authenticated staff (mutations gated by transport capabilities) | `recorded` | `none` |
| **EMS Transport** *(merged in #150)* | `GET /transport/ems` (`transport.ems`) | `Transport\TransportDashboardController@ems` | `Pages/Transport/Ems.tsx` | Authenticated staff (mutations gated by transport capabilities) | `recorded` | `none` |
| **Care Transitions Transport** *(merged in #150)* | `GET /transport/care-transitions` (`transport.care-transitions`) | `Transport\TransportDashboardController@careTransitions` | `Pages/Transport/CareTransitions.tsx` | Authenticated staff (mutations gated by transport capabilities) | `recorded` | `none` |
| **Transport Resources** *(explicitly notes Internal Resources capacity is a configured planning figure, not a live count; merged in #150)* | `GET /transport/resources` (`transport.resources`) | `Transport\TransportDashboardController@resources` | `Pages/Transport/Resources.tsx` | Authenticated staff | **`simulated` (configured baseline)** — team/vendor capacity comes from static `config/transport.php` planning figures; busy is counted from active assignments | `none` |
| **Transport Analytics** *(Study altitude)* | `GET /transport/analytics` (`transport.analytics`) | `Transport\TransportDashboardController@analytics` | `Pages/Transport/Analytics.tsx` | Authenticated staff | `recorded` (`TransportOperationsService`) | `none` |
| **Staffing Office** *(domain header landing; missing shift requirements read "Unknown" for coverage, Units at risk, and Gap headcount; gaps and open requests sit above the reference workforce roster; merged in #150)* | `GET /staffing` (`staffing`) | `Staffing\StaffingDashboardController@index` | `Pages/Staffing/StaffingOffice.tsx` | Authenticated staff; fulfillment actions require `can:manageStaffingOperations` | `recorded` (`StaffingOperationsService`, `CanonicalStaffingService`, `CoverageService`; synthetic workforce assumptions under `DEMO_MODE`) | `none` |
| **Staffing Alignment Administration** | `GET /staffing/administration` (`staffing.administration`) | `Deployment\DeploymentConsoleController@staffingWizard` | `Pages/Deployment/StaffingWizard.tsx` | `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) | `recorded` (`StaffImportOrchestratorService`, staffing roster tables) | `none` |

---

## 6. Ancillary (Radiology, Laboratory, Pharmacy, and EVS)

Diagnostic imaging, clinical laboratory & blood bank, medication & IV room operations, ancillary turnaround-time analytics, and mobile-only EVS turns.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Imaging Flow Board** *(durations in hours & minutes; plain-word filter labels via `codeLabel` such as `STAT`, `ED`; merged in #154)* | `GET /radiology` (`radiology.flow-board`) | `RadiologyController@index` | `Pages/Radiology/FlowBoard.tsx` | Authenticated staff (patient detail gated by `viewAncillaryPatientDetail`; barrier writes by `manageAncillaryBarriers`) | `recorded` (`RadiologyFlowBoardService`, `SlaEvaluator`) | `none` |
| **Radiology Order Worklist** *(durations in hours & minutes; plain-word filter labels; merged in #154)* | `GET /radiology/worklist` (`radiology.worklist`) | `RadiologyController@worklist` | `Pages/Radiology/Worklist.tsx` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded` + optional **`simulated`** breach-risk planning model (`config/radiology/breach_risk_model.json`, labeled) | `none` |
| **Modality Utilization** | `GET /radiology/modality` (`radiology.modality`) | `RadiologyController@modality` | `Pages/Radiology/ModalityUtilization.tsx` | Authenticated staff | `recorded` (`ModalityUtilizationService`) | `none` |
| **Reads & Results** *(durations in hours & minutes; plain-word report-state filter labels; merged in #154)* | `GET /radiology/reads` (`radiology.reads`) | `RadiologyController@reads` | `Pages/Radiology/Reads.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`RadiologyReadsService`) | `none` |
| **Radiology TAT Analytics** *(Study altitude; themed charts with 12px text floor #153)* | `GET /analytics/radiology-tat` (`analytics.radiology-tat`) | `Analytics\RadiologyTatController@__invoke` | `Pages/Analytics/RadiologyTat.tsx` | Authenticated staff | `recorded` (`RadiologyTatAnalyticsService`) | `none` |
| **IR Suite Utilization** *(Study altitude; themed charts with 12px text floor #153)* | `GET /analytics/ir-utilization` (`analytics.ir-utilization`) | `Analytics\IrSuiteController@__invoke` | `Pages/Analytics/IrSuite.tsx` | Authenticated staff | `recorded` (`IrSuiteAnalyticsService`) | `none` |
| **Laboratory Flow Board** *(durations in hours & minutes; plain-word filter labels like `STAT`, `ED`, `OR gate`; merged in #154)* | `GET /lab` (`lab.flow-board`) | `LabController@index` | `Pages/Lab/FlowBoard.tsx` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded` (`LabFlowBoardService`) | `none` |
| **Specimen Tracker** *(durations in hours & minutes; plain-word filter labels; merged in #154)* | `GET /lab/specimens` (`lab.specimens`) | `LabController@specimens` | `Pages/Lab/Specimens.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`LabSpecimensService`) | `none` |
| **Decision-Pending Lab Results** *(durations in hours & minutes; plain-word filter labels; merged in #154)* | `GET /lab/pending-decisions` (`lab.pending-decisions`) | `LabController@pendingDecisions` | `Pages/Lab/PendingDecisions.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` + optional **`simulated`** AM readiness model (`config/lab/am_readiness_model.json`, labeled) | `none` |
| **Blood Bank Readiness** *(leads with "Needs action" — blocked, active MTP, or unknown required product — then expandable "Ready" and "No blood requirement" groups; durations in hours & minutes; plain-word filter labels; merged in #154)* | `GET /lab/blood-bank` (`lab.blood-bank`) | `LabController@bloodBank` | `Pages/Lab/BloodBank.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`LabBloodBankService`) | `none` |
| **Anatomic Pathology Aging** *(durations in hours & minutes; plain-word labels; merged in #154)* | `GET /lab/anatomic-path` (`lab.anatomic-path`) | `LabController@anatomicPathology` | `Pages/Lab/AnatomicPathology.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`LabAnatomicPathService`) | `none` |
| **Laboratory TAT Analytics** *(Study altitude; themed charts with 12px text floor #153)* | `GET /analytics/lab-tat` (`analytics.lab-tat`) | `Analytics\LabTatController@__invoke` | `Pages/Analytics/LabTat.tsx` | Authenticated staff | `recorded` (`LabTatAnalyticsService`) | `none` |
| **Medication Flow Board** *(durations in hours & minutes; plain-word filter labels like `STAT`, `First dose`, `ED`; merged in #154)* | `GET /pharmacy` (`pharmacy.flow-board`) | `PharmacyController@index` | `Pages/Pharmacy/FlowBoard.tsx` | Authenticated staff (`viewAncillaryPatientDetail` / `manageAncillaryBarriers`) | `recorded` (`PharmacyFlowBoardService`) | `none` |
| **Discharge Med Readiness** *(durations in hours & minutes; plain-word labels; merged in #154)* | `GET /pharmacy/discharge-meds` (`pharmacy.discharge-meds`) | `PharmacyController@dischargeMeds` | `Pages/Pharmacy/DischargeMeds.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`PharmacyDischargeReadinessService`) | `none` |
| **IV Room & Batches** *(durations in hours & minutes; plain-word labels; merged in #154)* | `GET /pharmacy/iv-room` (`pharmacy.iv-room`) | `PharmacyController@ivRoom` | `Pages/Pharmacy/IvRoom.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` (`PharmacyIvRoomService`) | `none` |
| **Dispense & Delivery** *(durations in hours & minutes; plain-word labels; merged in #154)* | `GET /pharmacy/dispense` (`pharmacy.dispense`) | `PharmacyController@dispense` | `Pages/Pharmacy/Dispense.tsx` | Authenticated staff (`viewAncillaryPatientDetail`) | `recorded` + optional **`simulated`** stockout forecast (`config/pharmacy/forecast_model.json`, labeled) | `none` |
| **Controlled Substances** *(durations in hours & minutes; plain-word labels; merged in #154)* | `GET /pharmacy/controlled` (`pharmacy.controlled`) | `PharmacyController@controlled` | `Pages/Pharmacy/Controlled.tsx` | `viewControlledSubstanceOperations` (enforced via `PharmacyControlledRequest`) | `recorded` (`ControlledSubstanceOperationsService`) | `none` |
| **Pharmacy TAT Analytics** *(Study altitude; themed charts with 12px text floor #153)* | `GET /analytics/pharmacy-tat` (`analytics.pharmacy-tat`) | `Analytics\PharmacyTatController@__invoke` | `Pages/Analytics/PharmacyTat.tsx` | Authenticated staff | `recorded` (`PharmacyTatAnalyticsService`) | `none` |
| **Bed Cleaning / EVS Turns** *(Mobile-Only)* | *No staff web page* (API `/api/evs/*` + Hummingbird mobile) | `Api\Evs\EvsRequestController` | *Mobile-only (Hummingbird)* | `mobileRead` / `mobileAct` | `recorded` | Out of desktop web scope |

---

## 7. Home and Patient Messages

Acute Hospital-at-Home (Virtual Ward) and accountable staff–patient messaging inbox (Nightingale bridge). All routes in this domain are **disabled by default**.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Virtual Ward Command** | `GET /home/command` (`home.command`) | `HomeDashboardController@command` | `Pages/Home/Command.tsx` | Authenticated staff | `recorded` (`Home\HomeCommandService`, `Home\HewsService`) | **`HOME_HOSPITAL_ENABLED` (`false`)** (`HOME_HOSPITAL_RPM_INGEST_ENABLED=false`, `HOME_HOSPITAL_EDDY_ENABLED=false`) |
| **Virtual Bed Board (Home Census)** | `GET /home/census` (`home.census`) | `HomeDashboardController@census` | `Pages/Home/Census.tsx` | Authenticated staff | `recorded` (`home.*` episodes, `HewsService`) | **`HOME_HOSPITAL_ENABLED` (`false`)** |
| **Home Referrals & Eligibility** | `GET /home/referrals` (`home.referrals`) | `HomeDashboardController@referrals` | `Pages/Home/Referrals.tsx` | Authenticated staff | `recorded` (`Home\HomeReferralService`) | **`HOME_HOSPITAL_ENABLED` (`false`)** |
| **Transitions of Care (Home)** | `GET /home/transitions` (`home.transitions`) | `HomeDashboardController@transitions` | `Pages/Home/Transitions.tsx` | Authenticated staff | `recorded` (`home.*` transitions) | **`HOME_HOSPITAL_ENABLED` (`false`)** |
| **Home Logistics & Field Visits** | `GET /home/logistics` (`home.logistics`) | `HomeDashboardController@logistics` | `Pages/Home/Logistics.tsx` | Authenticated staff | `recorded` (`home.*` visits & equipment) | **`HOME_HOSPITAL_ENABLED` (`false`)** |
| **Patient Message Inbox** *(Nightingale staff bridge)* | `GET /patient-communications` (`patient-communications.index`) | `PatientCommunicationController@index` | `Pages/PatientCommunications/Index.tsx` | `can:viewPatientCommunications` (reads); `can:respondPatientCommunications` (claim/reply/close/reassign/reroute) + live responsibility-pool check | `recorded` (`StaffPatientCommunicationService`, content-free inbox projection, `ProtectPatientCommunicationResponse` no-store headers) | **`NIGHTINGALE_ENABLED` + `NIGHTINGALE_MESSAGING_ENABLED` + `NIGHTINGALE_STAFF_MESSAGING_ENABLED` + `governance_status === 'approved'`** (all default `false`) |

---

## 8. Analysis and Improvement

Operations Intelligence hub, Patient-Flow Arena (OCPM), process improvement & PDSA cycles, and governed DRG care-pathway catalog / demo.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Intelligence Hub** | `GET /analytics` (`analytics`) | `Analytics\AnalyticsController@index` | `Pages/Analytics.jsx` (`section=hub`) | Authenticated staff | `recorded` (`OperationsAnalyticsService`) | `none` |
| **Live Signals** | `GET /analytics/live` (`analytics.live`) | `Analytics\AnalyticsController@live` | `Pages/Analytics.jsx` (`section=live`) | Authenticated staff | `recorded` | `none` |
| **Retrospective Review** | `GET /analytics/retrospective` (`analytics.retrospective`) | `Analytics\AnalyticsController@retrospective` | `Pages/Analytics.jsx` (`section=retrospective`) | Authenticated staff | `recorded` | `none` |
| **Predictive Planning** | `GET /analytics/predictive` (`analytics.predictive`) | `Analytics\AnalyticsController@predictive` | `Pages/Analytics.jsx` (`section=predictive`) | Authenticated staff | `recorded` + **`simulated`** surge heuristic (labeled) | `none` |
| **Process Intelligence** | `GET /analytics/process-intelligence` (`analytics.process-intelligence`) | `Analytics\AnalyticsController@processIntelligence` | `Pages/Analytics.jsx` (`section=process-intelligence`) | Authenticated staff | `recorded` | `none` |
| **Opportunity Portfolio** | `GET /analytics/opportunities` (`analytics.opportunities`) | `Analytics\AnalyticsController@opportunities` | `Pages/Analytics.jsx` (`section=opportunities`) | Authenticated staff | `recorded` (rule-assigned priority confidence constants, not statistical intervals) | `none` |
| **Scenario Workbench** | `GET /analytics/workbench` (`analytics.workbench`) | `Analytics\AnalyticsController@workbench` | `Pages/Analytics.jsx` (`section=workbench`) | Authenticated staff | **`simulated`** (interactive what-if bed/capacity simulation constants) | `none` |
| **Data Quality** | `GET /analytics/data-quality` (`analytics.data-quality`) | `Analytics\AnalyticsController@dataQuality` | `Pages/Analytics.jsx` (`section=data-quality`) | Authenticated staff | `recorded` (`DataQualityAgentService`) | `none` |
| **Patient-Flow Arena (OCPM)** | `GET /analytics/arena` (`analytics.arena`) | `Analytics\AnalyticsController@arena` | `Pages/Analytics/Arena.tsx` | Authenticated staff | `recorded` (de-identified OCEL 2.0 discovery via Arena sidecar; governed AI drafts require `ops:draft`) | **`ARENA_ENABLED` (`false`)**; AI copilot gated separately by **`ARENA_AI_ENABLED` (`false`)** |
| **Improvement Bottlenecks** | `GET /improvement/bottlenecks` (`improvement.bottlenecks`) | `DashboardController@bottlenecks` | `Pages/Improvement/Bottlenecks.jsx` | Authenticated staff | `recorded (demo fallback)` (demo resource panel shown only in demo mode) | `none` |
| **Process Analysis** | `GET /improvement/process` (`improvement.process`) | `ProcessAnalysisController@index` | `Pages/Improvement/Process.jsx` | Authenticated staff | `recorded (demo fallback)` (sample OCEL maps under demo mode; Statistics & Optimization tabs withdrawn / **`planned`**) | `none` |
| **Root Cause Analysis** | `GET /improvement/root-cause` (`improvement.root-cause`) | `DashboardController@rootCause` | `Pages/Improvement/RootCause.jsx` | Authenticated staff | `recorded (demo fallback)` (sample findings in demo mode; explicit empty state otherwise) | `none` |
| **Active Cycles** | `GET /improvement/active` (`improvement.active`) | `DashboardController@active` | `Pages/Improvement/Active.jsx` | Authenticated staff | `recorded` | `none` |
| **Improvement Opportunities** | `GET /improvement/opportunities` (`improvement.opportunities`) | `DashboardController@opportunities` | `Pages/Improvement/Opportunities.jsx` | Authenticated staff | `recorded` | `none` |
| **Improvement Library** | `GET /improvement/library` (`improvement.library`) | `DashboardController@library` | `Pages/Improvement/Library.jsx` | Authenticated staff | `recorded` | `none` |
| **PDSA Cycles (List / Create / Detail)** | `GET /improvement/pdsa` (`index`), `/create` (`create`), `/{id}` (`show`) | `DashboardController@{pdsaIndex,pdsaCreate,pdsaShow}` | `Pages/Improvement/PDSA/{Index,Create,Show}.jsx` | Authenticated staff | `recorded` | `none` |
| **Care Pathways Catalog Explorer & Version Detail** | `GET /care-pathways/catalog` (`care-pathways.catalog`), `/{versionUuid}` (`show`) | `CarePathwayCatalogPageController@{index,show}` | `Pages/CarePathways/Catalog/{Index,Show}.tsx` | `can:viewCarePathwayCatalog` | `recorded` — **inactive governance/reference catalog** (`clinical_signoff: 0`; clinical serving **`planned`**) | **`CARE_PATHWAYS_GOVERNANCE_ENABLED` (`false`)** (plus 8 serving flags default `false`) |
| **Pathway Journey Demo** | `GET /care-pathways/demo` (`care-pathways.demo`) | `CarePathwayDemoPageController@__invoke` | `Pages/CarePathways/Demo.tsx` | Authenticated staff | **`simulated`** (`heart-failure-awareness-demo-v1` synthetic read-only scenario) | **`CARE_PATHWAYS_DEMO_ENABLED` (`false`)** |

---

## 9. Administration and Integrations

Zephyrus-native identity, role/capability governance, audit trails, access reviews, system health, cockpit thresholds, AI provider governance, enterprise setup, data protection, and interoperability control plane.

| Capability / Screen | Route & Name | Controller & Method | Page File | Required Permission | Data Origin | Feature Flag (Default) |
|---|---|---|---|---|---|---|
| **Administration Overview** | `GET /admin` (`admin.dashboard`) | `Admin\AdminDashboardController@__invoke` | `Pages/Admin/Dashboard.tsx` | `can:viewAdministration` | `recorded` (`AdminReadinessService`) | `none` |
| **User Management (List / Create / Edit)** *(role picker lists every configured role; only `super_admin` can assign `super_admin`; existing role preserved on profile edit; merged in #144)* | `GET /users` (`users.index`), `/users/create` (`users.create`), `/users/{user}/edit` (`users.edit`) | `UserController@{index,create,edit}` | `Pages/Admin/Users/{Index.tsx,Create.tsx,Edit.tsx}` | `can:viewAdministration` + `viewIdentity` (list) / `manageIdentity` (create/edit/bulk lifecycle/scopes) / `managePrivileges` (role changes, direct capability grants & purge approval; step-up + audit) | `recorded` (`prod.users`, `auth.*`, `UserAuditRecorder`) | `none` |
| **Roles & Capabilities Catalog** *(read-only reference opening collapsed with sticky "On this page" section list, expand-all control, role capability counts, and policy-domain groups; merged in #163)* | `GET /admin/roles-capabilities` (`admin.roles-capabilities.index`) | `Admin\AuthorizationCatalogController@__invoke` | `Pages/Admin/RolesCapabilities.tsx` | `can:viewAdministration` + `can:viewAuthorization` | `recorded` (`config/authorization.php`, `AuthorizationCatalogService`) | `none` |
| **Authentication Providers (SSO/OIDC)** | `GET /admin/auth-providers` (`admin.auth-providers.index`) | `Admin\AuthProviderController@index` | `Pages/Admin/AuthProviders.tsx` | `can:viewAdministration` + `can:viewIdentity` | `recorded` (`auth.providers`, `config/auth-drivers.php`) | `none` |
| **User Audit Log** | `GET /admin/user-audit` (`admin.user-audit.index`) | `Admin\UserAuditController@index` | `Pages/Admin/UserAudit.tsx` | `can:viewAdministration` + `can:viewUserAudit` (`Capability::ViewAudit`) | `recorded` (`audit.*`) | `none` |
| **Access Reviews** *(single main landmark #158)* | `GET /admin/access-reviews` (`admin.access-reviews.index`) | `Admin\AccessReviewController@index` | `Pages/Admin/AccessReviews.tsx` | `can:viewAdministration` + `can:viewAccessReviews`; mutations require `can:manageAccessReviews` | `recorded` (access review campaigns & JSON/CSV evidence exports) | `none` |
| **System Health & Component Detail** | `GET /admin/system-health` (`index`), `/{component}` (`show`) | `Admin\SystemHealthController@{index,show}` | `Pages/Admin/SystemHealth.tsx` | `can:viewAdministration` + `can:viewSystemHealth`; diagnostics & acks require `can:runDiagnostics` | `recorded` (`SystemHealthService`) | `none` |
| **Cockpit Threshold Policy** *(opens collapsed by domain with sticky "On this page" list, expand-all control, policy/conflict counts, auto-expand on filter/edit/history; merged in #163)* | `GET /admin/cockpit/thresholds` (`admin.cockpit.thresholds`) | `Admin\CockpitPolicyController@index` | `Pages/Admin/CockpitThresholds.tsx` | `can:viewCockpitPolicy`; preview/request/decide/apply require `can:manageCockpitPolicy` (dual-control + step-up) | `recorded` (`ops.*` governed policy) | `none` |
| **AI Providers & Eddy Governance** *(sub-surface linked from `/admin`)* | `GET /admin/ai-providers` (`admin.ai-providers.index`) | `Admin\AiProviderPolicyController@index` | `Pages/Admin/AiProviders.tsx` | `can:viewAiGovernance` (read + dry-run simulator); mutations require `can:manageAiGovernance` (dual-control + step-up) | `recorded` (`eddy.*` provider profiles, surface policies, usage ledger) | `none` |
| **Enterprise Setup** | `GET /admin/enterprise-setup` (`admin.enterprise-setup`) | `Deployment\DeploymentConsoleController@index` | `Pages/Deployment/DeploymentConsole.tsx` | `can:viewDeploymentConsole` (`Capability::ViewEnterpriseSetup`); registry import mutations require `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) | `recorded` (facility/organization/unit topology & governed imports) | `none` |
| **Hospital Branding** *(organization & single-facility branding; merged in #140)* | `GET /admin/branding` (`admin.branding`); preview `POST /admin/branding/preview`; save `POST /admin/branding`; reset `DELETE /admin/branding/{profile}`; public logo asset `GET /branding/{profile}/{slot}` | `Admin\BrandingController@{index,preview,update,destroy,asset}` | `Pages/Admin/Branding.tsx` | `can:viewDeploymentConsole` (`Capability::ViewEnterpriseSetup`) to view & preview; `can:manageDeploymentConfig` (`Capability::ManageEnterpriseSetup`) + `throttle:branding-write` to save & reset; public logo asset route runs cookie-free with `throttle:branding-asset` & SVG sanitization | `recorded` (`brand_profiles`, soft-delete reversible reset, audited via `UserAuditRecorder`) | `none` *(merged in #140)* — sets hospital name, light/dark logos, compact mark, and one accent colour; brand appears only in top-bar logo area, sign-in card, line under top bar, and active section marker; accent close to a status colour stays in logo only; reset returns Zephyrus default |
| **Data Protection & Clinical Payload Policy** *(sub-surface linked from `/admin`)* | `GET /admin/data-protection` (`admin.data-protection.index`) | `Admin\DataProtectionController@__invoke` | `Pages/Admin/DataProtection.tsx` | `can:viewAdministration` + `can:viewIntegrations` | `recorded` (`ClinicalPayloadProtectionService`, `config/clinical-payloads.php`) | `none` |
| **Integration Control Plane** *(domain header landing)* | `GET /integrations` (`integrations`) | `Integrations\IntegrationConsoleController@index` | `Pages/Integrations/Index.tsx` | `can:viewIntegrations`; granular mutations gated by `manageIntegrationConfiguration`, `operateIntegrations`, `approveIntegrationChanges`, `rotateIntegrationCredentials`, `executeDestructiveReplay`, `manageOutboundPolicy`, `manageDataStewardship` | `recorded` (`integrations.*` connectors, replay queues, governed changes) | `none` |

---

## 10. Authorization Capability Catalog (44 Capabilities + 3 Ancillary Gates)

Traced directly from `app/Authorization/Capability.php`, `config/authorization.php`, and `app/Providers/AuthServiceProvider.php`.

### Canonical Role Codes Mapped to Staff Handbooks

| Role Handbook | Covered `config/authorization.php` Role Codes & Workforce Codes |
|---|---|
| [Charge Nurse](./roles/charge-nurse.md) | `charge_nurse`, `bedside_nurse`, `hospitalist`, `intensivist`, `case_manager`, `discharge_coordinator` |
| [Bed Manager](./roles/bed-manager.md) | `bed_manager`, `house_supervisor`, `capacity_lead`, `ops_leader` |
| [Perioperative Manager](./roles/perioperative-manager.md) | `periop_manager`, `or_nurse` (`perioperative_nurse`) |
| [Emergency Lead](./roles/emergency-lead.md) | `ed_nurse` (`emergency_nurse`), `emergency_physician` |
| [Transport and Staffing Coordinator](./roles/transport-and-staffing.md) | `transport_dispatcher`, `transfer_center`, `transport`, `staffing_coordinator` |
| [Ancillary Leads](./roles/ancillary-leads.md) | `radiologist`, `radiologic_technologist`, `ct_technologist`, `mri_technologist`, `sonographer`, `medical_laboratory_scientist`, `pharmacist`, `pharmacy_technician`, `pi_lead`, plus mobile-only `evs` |
| [Executive](./roles/executive.md) | `executive`, `user` |
| [Administrator](./roles/administrator.md) | `super_admin`, `admin` *(widened in #144 to include `ManageEnterpriseSetup`, all integration control-plane capabilities, and `ManageDataStewardship`)*, `superuser` (`super_user`), `identity_admin`, `privilege_admin`, `facility_admin`, `cockpit_policy_steward`, `ai_governance_steward`, `auditor`, `integration_admin`, `integration_operator`, `integration_approver`, `data_steward`, `care_pathway_author`, `care_pathway_evidence_reviewer`, `care_pathway_clinical_approver`, `care_pathway_release_manager`, `care_pathway_viewer` |

### Capabilities by Domain

| Authorization Domain | Capabilities (`Capability` Enum) | Notes |
|---|---|---|
| **Administration (4)** | `viewAdministration`, `viewAuthorization`, `viewSystemHealth`, `runDiagnostics` | Native administration console & health diagnostics |
| **Identity and Access (6)** | `viewIdentity`, `manageIdentity`, `managePrivileges`, `viewAudit` *(gate `viewUserAudit`)*, `viewAccessReviews`, `manageAccessReviews` | Step-up auth & dual-control enforced on purge/privilege changes |
| **Enterprise Configuration (3)** | `viewEnterpriseSetup` *(gate `viewDeploymentConsole`)*, `manageEnterpriseSetup` *(gate `manageDeploymentConfig`)*, `manageFacilityAdministration` | Facility topology & staffing alignment wizard |
| **Healthcare Interoperability (8)** | `viewIntegrations`, `manageIntegrationConfiguration`, `operateIntegrations`, `approveIntegrationChanges`, `rotateIntegrationCredentials`, `executeDestructiveReplay`, `manageOutboundPolicy`, `manageDataStewardship` | Strict separation between operator, approver, and credential/replay authority |
| **Operational Policy Governance (4)** | `viewCockpitPolicy`, `manageCockpitPolicy`, `viewAiGovernance`, `manageAiGovernance` | Dedicated policy stewards; dual-controlled governed changes |
| **Care Pathway Governance (8)** | `viewCarePathwayCatalog`, `adoptCarePathwaySource`, `authorCarePathwayContent`, `reviewCarePathwayEvidence`, `approveCarePathwayClinical`, `activateCarePathwayCatalog`, `viewEncounterCarePathway`, `manageCarePathwayInstances` | Separation of authoring, evidence review, clinical approval, and release |
| **Healthcare Operations (8)** | `manageStaffingOperations`, `requestTransportOperations`, `manageTransportDispatch`, `progressTransportOperations`, `viewPatientCommunications`, `respondPatientCommunications`, `useEddyActions`, `writeOrCases` | Workforce-scopable per facility (`workforce_scoped_capabilities`) |
| **Mobile (3)** | `assumeAnyMobilePersona`, `mobileRead`, `mobileAct` | Hummingbird native companion token scopes |
| **Ancillary Operational Gates (3)** | `manageAncillaryBarriers`, `viewAncillaryPatientDetail`, `viewControlledSubstanceOperations` | Additive role-based gates defined in `AuthServiceProvider.php` |

---

## 11. Eddy 2.0 Draft-Only Action Catalog (15 Actions)

Traced from `app/Services/Eddy/EddyActionService.php` (`CATALOG`). Eddy follows **"Advice, Not Autopilot"**: it proposes governance drafts (`Recommendation(draft) → OperationalAction(draft) → Approval(pending)`) via `ops:draft` and **never holds `ops:approve`** or mutates operational tables directly.

| Action Type | Tier | Risk | Alert Key Family | Operational Summary |
|---|---|---|---|---|
| `flag_barrier` | T1 | low | *(default fallback)* | Flag a throughput/discharge barrier |
| `propose_huddle_action` | T1 | low | `staffing.` | Propose a huddle action item |
| `propose_visit_reschedule` | T1 | low | *(composer-invoked)* | Propose a Home Hospital visit reschedule |
| `flag_rpm_gap` | T1 | low | *(composer-invoked)* | Flag a Home Hospital RPM monitoring gap |
| `flag_transition_barrier` | T1 | low | *(composer-invoked)* | Flag a transition-of-care barrier |
| `propose_transport_dispatch` | T2 | medium | `flow.` | Propose a transport dispatch |
| `flag_pathway_deviation` | T2 | medium | `quality.sepsis_conformance` | Flag a care-pathway conformance deviation (Arena) |
| `propose_pdsa_cycle` | T2 | medium | *(copilot-invoked)* | Draft a PDSA improvement cycle |
| `propose_pathway_correction` | T2 | medium | *(copilot-invoked)* | Draft a care-pathway correction |
| `propose_hah_enrollment` | T2 | medium | *(composer-invoked)* | Propose Hospital-at-Home enrollment |
| `propose_stepdown_cohort` | T2 | medium | *(composer-invoked)* | Propose a step-down decant cohort |
| `propose_home_discharge` | T2 | medium | *(composer-invoked)* | Propose a home-episode discharge |
| `propose_bed_placement` | T3 | high | `rtdc.` | Propose a bed placement |
| `propose_escalation_response` | T3 | high | `home.` | Propose a home-episode escalation response |
| `propose_surge_plan` | T3 | critical | `ed.` | Propose a surge / red-stretch plan |

---

## 12. Clinical & Operational Methods and Citations

All quantitative scores and operational frameworks used in Zephyrus are summarized below with their code locations, authoritative references, and explicit disclosure of Zephyrus-internal heuristics.

| Method / Score | Code Implementation | Authoritative Reference | Disclosure & Scope |
|---|---|---|---|
| **NEDOCS** | `app/Services/Ed/NedocsService.php`, `Cockpit\DrillBuilder.php` | Weiss SJ, Derlet R, Arndahl J, et al. *Acad Emerg Med.* 2004;11(1):38–50. | Standard 5-input linear formula clamped `0–200` across 6 Weiss bands (`Not busy` to `Dangerous`), 36h lookback. |
| **Emergency Severity Index (ESI 1–5)** | `app/Services/Ed/{Triage,Treatment,AcuityPrediction}Service.php`, `Home\HomeReferralService.php` | AHRQ / ENA *Emergency Severity Index Implementation Handbook* (v4/v5). | Displays `No ESI recorded` when null; ESI 3–5 stability filter used in Home Hospital ED referral screening. |
| **IHI RTDC (Real-Time Demand & Capacity)** | `app/Services/Rtdc/*`, `ReconciliationService.php` | IHI *Hospital-Wide Patient Flow* White Paper (Rutherford et al., 2017/2020); Resar et al., *Jt Comm J Qual Patient Saf* 2011. | Maps to Predict Capacity, Predict Demand, Develop Plan (Unit/Service/Global Huddles), and Evaluate Yesterday's Plan. |
| **GMLOS & Discharge Risk Proxy** | `app/Services/Rtdc/RiskAssessmentService.php` | CMS *IPPS Final Rule — MS-DRG GMLOS Tables*. | GMLOS is a CMS benchmark; Zephyrus's composite score (`>=0.40` High / `0.20–0.39` Moderate / `<0.20` Low) is a **transparent operational proxy**, not a validated clinical readmission instrument (e.g., LACE/HOSPITAL). |
| **Acuity-Weighted Nursing Capacity** | `app/Services/AcuityService.php` | ANA *Principles for Nurse Staffing* (3rd ed.) / AONL standards (rationale). | Internal tier weights (`1: 1.0`, `2: 1.3`, `3: 1.7`, `4: 2.2`) are **institutional operational heuristics**, not statutory nurse-to-patient ratios. |
| **HEWS & CMS AHCAH Waiver Floor** | `app/Services/Home/HewsService.php`, `config/home_hospital.php` | Royal College of Physicians *NEWS2* (2017); CMS *Acute Hospital Care at Home (AHCAH)* waiver conditions; Levine DM et al. (2024); FDA *Clinical Decision Support Software* Guidance (2022). | Deterministic 4-component score (5 RPM-observable NEWS2 vitals — consciousness and supplemental O₂ omitted — plus 24h baseline delta, 6h slope, 6h adherence). Bands `0–4` Low / `5–6` Medium / `>=7` High. Human-in-the-loop escalation only. |
| **Perioperative Block, Prime-Time & Turnover Metrics** | `app/Services/Analytics/{Block,Or,Primetime}UtilizationService.php`, `TurnoverTimesService.php`, `RoomRunningService.php` | AACD *Procedural Times Glossary*; Dexter F, Macario A, et al. (OR utilization literature). | Uses `PERCENTILE_CONT(0.5)` median vs mean turnover and `CASES_PER_OR_DAY = 5.0` capacity heuristic. |
| **Ancillary SLA, Blood Bank & USP `<797>` BUD** | `app/Services/Ancillary/SlaEvaluator.php`, `Radiology/*`, `Lab/*`, `Pharmacy/*` | CAP/CLIA laboratory standards; ACR *Practice Parameter for Communication of Diagnostic Imaging Findings*; AABB *Standards for Blood Banks*; USP `<797>` (Beyond-Use Date); DEA 21 CFR Part 1304. | Operational turnaround, critical-result, blood-readiness, sterile compounding BUD, and controlled-substance discrepancy monitoring. |
| **Virtual Rounds Priority & ETA** | `config/rounds.php`, `app/Services/Rounds/{RoundQueue,RoundEta}Service.php` | IHI / SHM Structured Interdisciplinary Bedside Rounds (SIBR) context. | Deterministic 6-band priority order and static additive ETA model (`8 min` base + acuity/input/coordination/uncertainty terms; 10-min notification damping). |
| **PDSA & OCEL 2.0 Process Mining** | `ProcessAnalysisController.php`, `Api\ArenaController.php`, `CarePathways\OcelActivityCoverageService.php` | Langley GJ et al., *The Improvement Guide* (IHI Model for Improvement); Berti A, Koren I, Adams JN, van der Aalst WMP, *OCEL 2.0 Specification* (2023). | Arena AI copilot enforces `ai_fitness_floor = 0.80` withholding rule and `ops:draft`-only proposals. |
| **MS-DRG Care Pathway Catalog** | `config/care-pathways.php`, `app/Services/CarePathways/*` | CMS *MS-DRG Definitions Manual & Grouper v43.1* (effective 2026-04-01 to 2026-09-30). | All 250 pathways are inactive governance/reference records (`clinical_signoff: 0`), not clinically approved live order sets. |
| **Cockpit Alert Hysteresis & Quality Bundles** | `config/cockpit.php`, `app/Services/Cockpit/{Alert,Status}Engine.php` | CMS HCAHPS; Surviving Sepsis Campaign (Evans et al., *Intensive Care Med* 2021); WHO *Guidelines on Hand Hygiene*. | Flap-damping (`open_holds = 2`, `clear_holds = 3`, `min_reconcile_interval = 30s`, `ttl_hours = 72h`). |
