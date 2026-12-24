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
