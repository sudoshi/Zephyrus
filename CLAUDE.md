# CLAUDE.md — Zephyrus

Project guidance for Claude Code. Engineering/build/deploy conventions live in
[AGENTS.md](./AGENTS.md); this file points at the design context.

## How work is run

Any change bigger than a single-file edit follows
**[.claude/rules/parallel-agents.md](./.claude/rules/parallel-agents.md)** —
worktree isolation, domain-boundary task splits, the single-writer file list, and
sequential rebase-and-merge. Read it before fanning out agents or opening a branch.

## Design Context

Zephyrus is a **product**-register surface (a hospital operations command center —
ED, RTDC, Perioperative, Process Improvement). Before any UI work, read:

- **[PRODUCT.md](./PRODUCT.md)** — strategic context: mixed command-center users
  (frontline / ops-leaders / executives via the role switcher), the "rigorous,
  composed, defensible" personality, anti-references, and the 5 design principles.
- **[DESIGN.md](./DESIGN.md)** — the visual system (+ `.impeccable/design.json`
  sidecar). North Star: **"The Operations Bridge."** System: **Aetheris**.

### The non-negotiables
- **One system: Aetheris.** Shared with Medgnosis and Aurora, in two themes
  (Clinical Obsidian dark, Daylight Ceramic light). The earlier blue/slate
  palette, the crimson and gold layer, Liquid Glass and NeumorUI are retired.
- **Depth has meaning:** raised = something you act on or a group; inset = an
  input, a track or a data well. Never a shadow alone: every raised or inset
  element has a border, and anything interactive has the 3:1 control edge, a
  focus state and a selected state.
- **Earned urgency:** ration status colour (optimal/caution/critical/info);
  reserve critical for real breaches. Never build an alarm-fatigue dashboard.
- **Status never by colour alone:** always pair with an arrow, icon or label.
- **Hospital brand boundary:** `--brand-accent` appears only in the top-bar logo
  area, sign-in, the header accent line, the active navigation marker and
  report headers. It never reaches status, charts, buttons, focus, text or
  surfaces.
- **Every screen answers:** what needs action now, why, who owns it, what next.
- **Dark-default**, dual-theme; metrics always `tabular-nums`.
- Accessibility target: **WCAG 2.2 AA (pragmatic)**.

### Token Canon — DO NOT regress (the consistency guardrail)

Set by the 2026-12-30 Aetheris migration (it supersedes the 2026-06-26 canon).
The **impeccable design hook** flags violations on every edit — keep it on.

- **Typography:** Inter via `font-sans` (default on `<body>`); Fira Code via
  `font-mono` for identifiers and codes only. Both are bundled (no third-party
  font requests). Weights **400/500/600**: `font-normal`/`font-medium`/`font-semibold`.
  **No `font-bold`/`font-extrabold`.** Sizes are the Tailwind scale
  (`text-xs` 12px … `text-4xl`); **no `text-[Npx]`, anywhere** — 12px is the
  floor and the old cockpit `text-[11px]` exception is gone. Metrics:
  `tabular-nums`.
- **Surfaces:** ONE primitive — `Components/ui/Surface.tsx`
  (`elevation="raised" | "inset" | "flat"`, `interactive`). Use `<Card>` /
  `<Panel>` (both delegate to Surface) or the `bg-healthcare-surface
  dark:bg-healthcare-surface-dark` + `border-healthcare-border` + `shadow-sm`
  treatment. Inputs and tracks use `bg-healthcare-well` + `shadow-inset` +
  `border-healthcare-border-control`. **Never** `bg-white` / `bg-gray-*`.
  Everything is opaque: **no `backdrop-filter` / `backdrop-blur`** in
  `resources/js` or `resources/css` outside the sign-in pages. Only floating
  elements (modals/dropdowns/tooltips) get `shadow-float` / `shadow-lg`.
- **Color:** `healthcare-*` tokens with a `dark:` pair, always. The values live
  in `tailwind.config.js` and mirror `resources/css/tokens-{light,dark}.css`;
  change them together. **No raw Tailwind palette**
  (`bg-gray/red/blue/green/amber/indigo/slate/white-*`) in `resources/js`, and
  **no `healthcare-*` name that is not defined** (Tailwind drops it silently).
  Status = `healthcare-critical/warning/success/info`. Interactive =
  `healthcare-primary`. Text on a solid themed fill is
  `text-healthcare-on-fill dark:text-healthcare-on-fill-dark`, not `text-white`
  (dark-theme fills are light).
- **Spacing:** 4px grid (Tailwind `p/gap/space-y` scale). One gutter owner —
  `Components/Common/PageContentLayout` (`p-4`); `DashboardLayout`/`AuthenticatedLayout`
  only center at `max-w-[var(--content-max-width)]`. No double gutter.
- **Shell and focus:** `resources/css/components/shell.css` (top bar, menus,
  palette, desk controls) and `components/focus.css` (the one focus ring, in
  `--focus`). Don't add a second focus style or remove an outline without
  replacing it.
- **Sanctioned exceptions:** the 7 Auth pages + `Components/Auth/*` + `GuestLayout`
  (`auth.css`, deliberate indigo/blue/cyan — don't recolor); `Pages/Design/*` (swatch
  gallery); categorical chart palettes / Nivo schemes / reactflow handle ports /
  dynamic `bg-${…}` classes (data-driven, not status). The status CSS-vars
  (`var(--critical)` etc.) are fine — they resolve to the same tokens.
  The **Patient Flow 4D Navigator** (`Components/PatientFlowNavigator/*` overlay CSS +
  WebGL scene) is a **dark-only wall instrument by design with full motion** ([SU]
  ruling 2026-07-19, HFE audit F-9) — don't theme it light, don't add reduced-motion
  gating, don't migrate its scoped overlay palette to Tailwind tokens.
- **Scripted floor:** `scripts/check-ui-canon.sh` hard-fails on faux-bold,
  any `text-[Npx]`, `oklch(`, any `backdrop-blur`/`backdrop-filter` outside the
  sign-in files, the retired packages and class names, and a NEW undefined
  `healthcare-*` name; the raw-palette, `text-white`-on-fill and
  undefined-token counts are ratchets (baselines may only go down).

Run `/impeccable <command>` (craft, critique, audit, polish, live, …) for design
work; every command reads PRODUCT.md + DESIGN.md first.
