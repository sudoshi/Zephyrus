# Persona and Liquid Glass execution · 23 December 2026
[Plan, findings and development checklist](../plans/persona-glass-2026-12-23.md)

Baseline on a94c6c20. Inspected routes, authorization, feature sharing, navigation projections, cockpit, operations and improvement sources. Chromium rendered a synthetic empty room list through the existing built Inertia bundle at 1366 and 390 px and displayed twelve rooms. No real patient records or production session used.

## Desktop pilot

The user chose desktop command center first and relevance without restricting access. The initial checklist preceded code changes. The shared shell also affects other authenticated routes. Native Hummingbird, the login screen and production remain unchanged.

- The dashboard header now identifies Command, Executive or selected scope. For house views it offers up to two authorized shortcuts. The command palette lists all matches in Your work. Domains keep canonical order within each priority tier. Deep links retain the current domain. A role can never grant a destination.
- Initial task choices are product hypotheses. Bed tracking serves house supervisors, bed managers, capacity leads, operations leaders and charge nurses. Case managers and discharge coordinators get discharge priorities. ED nurses get triage, OR nurses and periop managers get room status, transport dispatchers get dispatch, staffing coordinators get alignment when permitted, PI leads get active cycles, and executives get the brief. Catalog author, evidence reviewer, clinical approver and release manager get the catalog only when permitted. Unmapped roles retain normal navigation.
- The existing Command and Executive switch changes presentation. It does not impersonate another staff member. Scope remains independent. The catalog no longer requires the separate simulation flag.
- Shared glass materials apply to navigation, menus and search. The desktop command center adds a tinted backdrop, rounded measurement surfaces and a separate control layer. The CSS follows [Apple’s materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials). It is a web approximation. The wall keeps opaque panels and no task links.
- Room Status now shows empty and unavailable states separately. Seeded timing and detail are labeled simulation. The unused location list became a functional status filter because the service returns no location field. Counts stay board-wide. Refresh requests only roomStatus and the detail opens with a keyboard.

## Verification

- All 800 Vitest tests passed across 162 files, including the new navigation and room tests. The TypeScript check produced no diagnostics. The UI canon script and whitespace checks passed.
- Built into an isolated output directory to preserve the running application's assets. Existing build warnings include large chunks and outdated browser data.
- Chromium loaded the isolated build with synthetic Inertia, scope and snapshot fixtures. Body width matched the viewport at 320, 390, 1024, 1366 and 1440 px. Checked dark and light desktop views, Emergency first for ED, Command to Executive selection and URL, Integrations at 1024, keyboard input focus, Escape return to search trigger, and an emulated reduced-transparency preference (computed navigation backdrop filter was none). The wall fixture had no desk navigation, task strip or desktop overview styling. The room fixtures showed an empty state and keyboard-opened filtered detail.
- First browser pass found focus on the search container. Headless UI now targets the input. Added focus assertions to the authenticated Playwright spec for the next integrated run.
- Remaining checks include real authorization and feature combinations, integrated network failures and recovery, SSE, authenticated Playwright and PHP suites, iOS Safari, assistive technology and task timing. The shell pilot leaves domain ordering inside the cockpit stable. The fixture's live indicator reflects a fresh synthetic timestamp. The previews do not establish live data quality.

## Visual evidence

[Command at 1440 px](../evidence/persona-glass-2026-12-23/command.png) · [Executive at 1366 px](../evidence/persona-glass-2026-12-23/executive.png) · [ED workspaces at 1024 px](../evidence/persona-glass-2026-12-23/workspaces.png)

# Integrated rollout · 23–24 December 2026

Branch `feature/persona-glass`, based on `b19b9ef1`. Nothing is pushed or deployed. Every test used a throwaway database.

## What changed

**Invented figures are gone from staff pages.** Room Status, case management, ED, huddles, RTDC, OR analytics, improvement, the analytics hub and the brief now show recorded values, a dash or "Not recorded". With `DEMO_MODE` on, a page may fill gaps only if it names each simulated field.

**The menu matches the server.** Six roles were offered links that the server refused: identity admin, privilege admin, auditor, facility admin, cockpit policy steward and AI governance steward. A test now compares the menu with the server for every role, and with each of six feature flags on alone and off alone.

**Shared devices are safer.** Signing out clears the account's scope, selections and page history. A person with several roles can choose a duty, which changes suggestions and never access. Patient links no longer open on the shared wall.

**Work connects.** A discharge links to its pharmacy, transport and staffing queues with the encounter or unit kept. A root cause opens a prefilled PDSA draft that is saved only on submit.

**Large pages were split.** Integrations and patient communications are now separate panels, with tests written around their behavior.

## Faults found and fixed

| Fault | Effect |
|---|---|
| Waits calculated backwards | Diversion hours always read 0. Long ED and PACU waits never raised a recommendation to critical |
| Unit list rejected the `periop` type | The Unit Huddle page could not load |
| Transport status list included "in progress", which does not exist | A stat trip left the brief and recommendations once accepted |
| Recommendations counted at most 8 or 12 records | A card could say 8 boarders when there were 20 |
| Brief counted removed units | Its bed count differed from the command center |
| "Full brief" composed a second brief | The two screens could differ |
| Polled radiology, lab and pharmacy pages hid failed refreshes | Old figures were marked "Fresh" |
| Stale-data banner was white on amber | Contrast of 2.1 to 3.2, where 4.5 is needed |
| Care pathway catalog with nothing imported | The menu link answered "not found" |
| Hidden labels escaped the thresholds tables | The page scrolled sideways at 640 and 1024 px |

## Verification

| Check | Result |
|---|---|
| JavaScript | 982 tests in 189 files, all passed |
| PHP | 2,216 tests, 1 skipped. All pass once the mobile sources are prepared (see below) |
| Browser (Chromium) | 109 passed, 9 skipped |
| Type check, production build, PHP style, UI rules | Passed. The raw-color count fell from 76 to 65, and the limit with it |
| Layout | All 99 menu pages at 640, 1024 and 1920 px. One overflowed and is fixed. The care pathway catalog had no data to show, so its layout was not checked |

In the full PHP run, 27 tests failed because they read iOS and Android files that CI fetches first. After `bash scripts/prepare-mobile-contracts.sh`, their three test files passed (32 tests), as did CI's ten mobile contract checks. The operations services were edited while the full PHP run was in progress, so the 181 tests that use them were run again afterwards and passed. The catalog fix came last; its 59 tests passed. Nine browser tests are skipped because they need optional features or special test data.

Local PHP runs need `HOME_HOSPITAL_ENABLED`, `ARENA_ENABLED` and `VIRTUAL_ROUNDS_ENABLED` set to false, as in CI. The navigator browser tests need a browser with WebGL.

Not tested: screen readers, Safari and iOS, performance, and use on a real shift.

First CI run on the pull request: 12 of 13 checks passed. The browser check found amber figures on the OR utilization page at 3.18:1 in the light theme, which local data had not produced. The four cards there now show the figure in the normal text color, with an icon and a label for its band (`orUtilizationStatus.test.tsx`). The full JavaScript suite then passed with 998 tests. The amber and green text tokens are used the same way on other pages, so the light theme still needs a decision on darker text shades.

## Before a release

1. **`DEMO_MODE`.** If production should keep its sample process maps, root causes and simulated ED and huddle fields, set `DEMO_MODE=true` there. Otherwise those areas will read "Not recorded" or "not connected".
2. **Tell users that some numbers will rise.** Diversion hours, transport at risk, and critical boarding recommendations were too low before.
3. **Write access.** Decide which roles may make changes in each area. That review is tracked outside this public repository.
4. **Rollback.** Return to `b19b9ef1`. There are no database migrations. To restore only the former dashboards, set `COCKPIT_OVERVIEW_REDIRECTS=false`.
