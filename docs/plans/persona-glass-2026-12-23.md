# Zephyrus · role-aware workspaces and Liquid Glass
23 December 2026 · [Execution and verification](../devlog/persona-glass-2026-12-23.md)

## Decision and scope

Keep one Laravel/Inertia product. Rebuild the experience around the first decision on a shift, an explicit scope and a reliable way back. Lead with the desktop command center. Preserve shared responsive controls, then extend validated patterns to other staff pages and Hummingbird. Prioritize relevant duties while keeping every authorized tool reachable. Preserve the independent patient experience, wall lockdown, authentication, server authorization, feature controls, named URLs and audit trail. No production rollout in this initiative without a separate manual release.

## Evidence and priority

Baseline a94c6c20. Laravel route:list returned 631 registrations, 420 under api/. The 182 JSX/TSX files under Pages include examples and nested components. They are not a screen count. Bundling navigationConfig.ts and comparing the path portion of flattenNavigation against registered URIs gave 81 destinations with no grants or features and 101 with all flags and grants, across 15 domains. All 101 matched paths. This checks existence only. Browser sample used the built Inertia Room Status page with synthetic props at 1366 and 390 px. Remaining findings are code inspections, not measured usability outcomes.

| Priority | Evidence (paths under resources/js unless noted) | User impact and decision |
|---|---|---|
| P0 | Pages/Operations/RoomStatus.jsx:16–51, 93–136 and app/Services/Operations/RoomStatusService.php:14–32 | Empty list reproduced 12 invented rooms and 4 available. Refresh lacks handler, location state never filters. Backend projects a seeded day and synthesizes detail. Remove invented rows, identify simulation throughout, replace ineffective filter with supported status selection. Keep a live connection as separate work. |
| P0 review | Pages/Operations/CaseManagement.jsx imports fallback procedures and stats. Pages/Improvement/Process.jsx references mock-data. | Trace each missing-prop and mode branch. Distinguish sanctioned demo from missing operational evidence before allowing writes. These references alone do not prove a production leak. |
| P1 | config/navigationConfig.ts:188–220 vs app/Http/Middleware/HandleInertiaRequests.php:115–127 | Catalog and demo have independent controls. Parent requires demo even for a permitted catalog user. Derive visibility and landing from visible leaves. |
| P1 | Components/Navigation/TopNavbar.tsx:20–30, MobileNavDrawer.tsx:37, SectionMenuPanel.tsx:77–93 | Same ordering for every role. At 1024–1279 px drawer is gone and Integrations link still hidden. Left tab rail can clip on short screens. Prioritize assigned work, allow scrolling and cover intermediate widths. |
| P1 | Components/CommandCenter/RoleSwitcher.tsx:11–19, Pages/Dashboard/CommandCenter.tsx:252–260 | Disabled Service Line repeats the scope picker. Keep Command and Executive as views. Clarify global vs local scope, synchronize back and deep links. |
| P1 | Pages/Improvement/Process.jsx:395,415 | Statistics and Optimization lead to placeholders. Withdraw until there are defined measures, traceable inputs and usable outcomes. |
| P1 | components/ui/CommandPalette.tsx:42–86, Components/Navigation/UserMenu.tsx | Hard-coded dark search, overlay below sticky bar, no modal focus containment, long account menus. Share accessible dialog and material behavior. |
| P2 | app.tsx:19, Layouts/AuthenticatedLayout.tsx vs Components/Dashboard/DashboardLayout.tsx | OR-only title on a hospital product, competing theme/context implementations. Trace actual imports before retiring legacy code. |
| P2 | Pages/PatientCommunications/Index.tsx (1876 lines), Integrations/Index.tsx (1482), Improvement/RootCause.jsx (945) | High change surface. Split by query, selection, action, detail and permission boundary. File size is a review signal. |
| P2 | routes/web.php dashboard aliases, navigationConfig.ts Study, CommandCenter.tsx:301–315 | Overlapping inbox and brief, operational and retrospective utilization, and former dashboards. Preserve bookmarks. Use a summary and one canonical full task per purpose. Compare filters and actions before merging. |

## Target architecture

1. **Identity and context.** RoleCapabilityService → HandleInertiaRequests shares effective roles, can and features. Laravel policies and scoped queries remain authoritative on every read and write. Workspace ordering uses effective roles only for relevance. Explicit URL selection wins over suggested defaults. Multi-role ties follow canonical order. Unknown roles retain current ordering. Never infer department from a generic charge nurse title.
2. **Navigation.** Keep Cockpit / Workspaces / Study plus permitted Integrations and account administration. Attach affinity to existing domains. Project once for desktop, drawer and search. Filter by gates before ranking. Keep active workspace selected, including after a deep link. No second route catalog. Later, expose an assigned-duty selector for multi-role staff, session scoped to user and facility. Never persist patient context in preferences.
3. **Page structure.** One shell → title and facility/unit/time/source → urgent exceptions → queue or chart → contextual detail → authorized action and result. Keep filters and scroll on return. On phones stack actions, promote the first task, use a full-height sheet for detail. On wall show aggregated signals only. For Study, show period, denominator, comparison and metric definition before export.
4. **Data flow.** Domain service → typed Inertia snapshot for first paint → scoped queries for changing data. Separate source (simulation or operational), observed time, generation time and freshness limit. Distinguish initial loading, valid zero, empty cohort, denied, stale, failed and partial. Refetch on scope change, cancel superseded requests, clear selection on lost access. Reuse domain calculators across summary and drill. Require server validation, conflict handling and audit IDs for actions.
5. **Visual system.** Follow [Apple’s materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials). Float a capsule of navigation controls above content, use a luminous inset edge, tinted translucent fill, soft shadow, backdrop saturation and blur on floating menus. Nest selected pills inside segmented controls. Keep tables, charts, alerts and clinical copy on stable surfaces. Preserve brand, status words, icons and tabular numerals. Use opaque fallbacks for reduced transparency, contrast preference and unsupported browsers. Limit motion to short state changes and honor reduced motion. No blur per row or wall animation.

## Screen-level acceptance

| Surface | Desktop reading order | Failure and recovery |
|---|---|---|
| House command | View and scope, assigned task, facility and pressure, feed age, alerts, census, domain drills, objectives | Suppress false freshness. Retry refresh without losing the selected unit. Preserve severity text at 200% zoom. |
| Executive | Same safety strip, objectives, brief, domains | A missing brief must leave the scorecard usable. Show source time for each comparison. |
| Unit or service | Resolved scope, local pressure, staffing and owned queue | If scope expires, clear detail and offer permitted scopes. Never silently substitute house totals. |
| Operational board | Simulation or source label, filter, refresh, total denominator, filtered rows | Distinguish no feed, empty feed, no matches and refresh failure. Keyboard activation opens the same detail as pointer. |
| Search | Input focused, relevant tasks, then all visible groups | Escape returns to opener. Empty result offers a clear query. No hidden action or fallback URL. |
| Shared wall | Facility, fixed clock, source age, alerts, summary in stable order | Ignore patient and drill links. Preserve required password change. No private shortcuts. |

## Persona contracts and consolidation

| Duty | First task → next decision | Boundary |
|---|---|---|
| House supervisor, bed manager | RTDC bed tracking → placement or unit huddle | House vs unit explicitly selected. 4D explains movement, board owns placement. |
| ED nurse | Emergency triage → treatment queue → flow escalation | Keep arrival analysis in Study. Preserve unit context. |
| OR nurse, periop manager | Room Status → case or turnover detail → schedule | Board owns now, Study owns utilization history. IR remains with Radiology. |
| Transport dispatcher, porter | Dispatch → assigned trip → handoff | Separate assignment rights from progressing a trip. |
| Staffing coordinator | Alignment → gap → approved reassignment | Separate planning from write permission. |
| Pharmacy, laboratory, radiology | Discipline queue → exception → result or delivery | Link ancillary summary to filtered owner. Validate staff-role mapping before enabling defaults. |
| Case manager, discharge coordinator | Discharge priorities → dependencies → transition | Distinguish inpatient discharge and Home Hospital eligibility. |
| PI lead | Active cycles → bottleneck → evidence → PDSA | Consolidate Active vs PDSA after comparing lifecycle and ownership. |
| Executive | Brief → variance → Study trend | Read-first view. Same numerator as command. No inferred extra access. |
| Steward, integration operator, auditor | Catalog, interface health or access review → evidence | Keep configuration, approval and audit distinct. Hide unavailable features. |
| Communications staff, patient | Governed inbox → thread → response | Preserve independent patient session and channels. No patient data in global search. |

## Development checklist and release gates

Desktop first per product direction. Run B, the catalog item of A and C on the command center first. Follow with the OR trust fixes before expanding workflow styling. Each box requires tests and a log entry.

### A · Trust before visual changes
- [x] Render missing and empty room payloads separately without fabricated KPIs. Label seeded board and modal. Test empty, absent and populated.
- [x] Wire refresh to Inertia, expose busy feedback, filter by returned status, retain denominator clarity and support keyboard detail.
- [x] Exercise catalog-only, demo-only, both, denied and disabled combinations across navigation projections.

### B · Desktop command center and shared shell
- [x] Make the current view explicit, separate house and scoped headings, surface the assigned task from canonical navigation and keep wall layout fixed.
- [x] Apply glass to facility controls, keep stable data panels and preserve freshness, severity, provenance, alert and drill semantics.
- [x] Use effective roles for domain priority in menu, drawer and palette. Test multi-role, unknown, denied and deep-link behavior.
- [x] Retire disabled Service Line option, retain scope picker and keyboard selection. Correct browser title.
- [x] Implement dark and light glass bar, menu sheets, segmented controls and account menu. Fix short rail and intermediate navigation. Verify opaque alternatives.
- [x] Bring search into the same visual and focus system. Check Escape, return focus, keyboard invocation and narrow heights.

### C · Verification of pilot
- [x] Run focused Vitest and isolated Vite build. Render synthetic command center Inertia fixtures in Chromium. Check widths 320, 390, 1024 and 1366, dark and light, and record limitations.
- [ ] Verify with authenticated seeded roles, refresh failure and recovery, scoped sessions and wall display. Run keyboard, screen reader, zoom, forced colors, Safari/iOS and performance checks before release.
  - **Partly done.** Seeded roles, failed refresh and recovery, scoped sessions, wall, keyboard, zoom, forced colors and automated accessibility checks pass in Chromium. Not done: screen reader, Safari/iOS and performance.

### D · Data contracts and workflow cleanup
- [x] Inventory each route owner, capability, feature, source, freshness, empty state, write and fallback. Compare with controller middleware using fixture accounts. Include optional modules.
  - [Staff page inventory](../audits/staff-route-inventory-2026-12-23.md): 99 pages, checked against the server for every role and with six flags on and off.
- [x] Introduce source/observation metadata in service DTOs. Replace Case Management defaults. Gate synthetic Process data. Test null, empty, clock skew, stale and partial feeds.
  - Null, empty, clock skew, stale and partial feeds are tested. Home Hospital and regional transfers still show no source time; the inventory lists them.
- [ ] Define live OR location IDs and observed time with operations. Remove synthetic details on operational path. Validate transitions, refresh errors and out-of-order responses.
  - **Open.** Room Status still runs on a labeled simulated clock. Operations must define the live feed and its location IDs.
- [x] Remove unfinished process tabs from discovery. Specify elapsed-time distribution and bottleneck comparison with sample sizes. Require evidence drill and no-data tests before reinstating.
  - [Measures to define first](process-measures-2026-12-23.md). The tabs return only when its tests pass.
- [x] Trace legacy dashboard redirects, context providers, local menu lists and theme keys. Migrate callers then archive unused paths with redirect tests.
  - Unused theme, mode and menu code is removed. Former dashboards stay as the tested rollback path. About 119 other unused files are left for a separate decision.

### E · Persona journeys
- [ ] Validate role aliases against workforce assignments. Add tested explicit duty switching, scoped reset and restoring authorized links. Resolve account changes without shared-device leakage.
  - **Partly done.** Duty switching, reset and account changes on a shared device are tested. Role names have not been checked against real staff assignments.
- [ ] Pilot house, ED and OR on one shift each. Test return from drill, scope change, stale feed, denied action, mobile interruption and wall privacy.
  - **Open.** Needs staff and a shift. The browser tests cover return from a drill, a stale feed and wall privacy.
- [x] Connect discharge and ancillary summaries to filtered pharmacy, lab, imaging, transport and staffing queues. Test ownership and handoff audit.
  - Links keep the encounter or unit. Transport requests with no recorded encounter cannot be matched to a discharge.
- [x] Compare inbox vs agent queue and executive brief variants field by field. Reuse one query and detail route each. Check KPI parity for fixed cohorts.
  - [Comparison](../audits/inbox-and-brief-comparison-2026-12-23.md). Four figures agree and are tested; two are different measures.
- [x] Consolidate cycle lists by status if equivalent. Link root cause to a prefilled draft with evidence and explicit save. Preserve old URLs.
  - Active is the PDSA list filtered by status. Old addresses still work.
- [x] Split communications and integration screens behind characterization tests. Verify independent approval and read-only audit paths. Test Home Hospital and care pathway flags independently.
  - Execute controls now appear only for accounts that may execute.

### F · Scale and release
- [ ] Apply validated primitives to login, cockpit, workspace headers, filters, detail sheets and Study. Document exceptions in DESIGN.md. Compare layouts at 200% zoom, tablet landscape and 1920px wall.
  - **Partly done.** The menu pages were checked at 640, 1024 and 1920 px, except the care pathway catalog, which did not open in the test. Glass stays on floating controls only; DESIGN.md lists what stays solid and why. Restyling sign-in needs separate approval, because that area is protected.
- [ ] Map web intents to Hummingbird role catalog and native materials. Test reduced transparency, older platform fallback, offline recovery and patient isolation.
  - **Open.** The native apps now live in their own repository.
- [ ] Measure baseline and pilot time to first correct action, wrong-scope actions, missed stale states, task completion and navigation reversals per persona. Proposed acceptance is zero wrong-scope writes or simulated-as-live readings, no critical accessibility findings and no regression in task completion or p95 interaction latency. Review with operators before expansion.
  - **Open.** Needs operators.
- [ ] Run JS, PHP and Playwright suites against isolated test data. Record release evidence, owner and rollback revision. Stage by feature, revert presentation independently of data fixes. Follow repository manual deploy checks only after approval.
  - **Partly done.** Suites are run and recorded in the log. Open: release owner, staging by feature and approval to deploy. Rollback revision: `b19b9ef1`.
