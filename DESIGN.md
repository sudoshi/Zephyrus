---
name: Zephyrus
description: Dark-default hospital operations command center on the Aetheris design system, with subtle per-hospital branding.
colors:
  canvas-dark: "#0b1017"
  surface-dark: "#111822"
  surface-elevated-dark: "#161f2c"
  well-dark: "#0a0f16"
  canvas-light: "#e8edf3"
  surface-light: "#f2f5f9"
  surface-elevated-light: "#f8fafd"
  well-light: "#e3e9f1"
  ink-dark: "#eaf2fb"
  ink-secondary-dark: "#b3c6db"
  ink-muted-dark: "#9ab0c7"
  ink-light: "#101d2e"
  ink-secondary-light: "#354c66"
  ink-muted-light: "#435972"
  border-dark: "#2b3746"
  border-light: "#ccd3db"
  border-control-dark: "#637f9e"
  border-control-light: "#687e97"
  primary-dark: "#38bdf8"
  primary-light: "#006397"
  on-fill-dark: "#091018"
  on-fill-light: "#ffffff"
  focus-dark: "#7dd3fc"
  focus-light: "#005896"
  status-optimal-dark: "#2ee6a6"
  status-optimal-light: "#00583f"
  status-caution-dark: "#f5b041"
  status-caution-light: "#774100"
  status-critical-dark: "#ff8295"
  status-critical-light: "#a50f39"
  status-info-dark: "#54c9ff"
  status-info-light: "#005683"
typography:
  display:
    fontFamily: "Inter, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: "2.125rem"
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Inter, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: "1.75rem"
  title:
    fontFamily: "Inter, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: "1.5rem"
  body:
    fontFamily: "Inter, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: "1.375rem"
  label:
    fontFamily: "Inter, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: "1rem"
    letterSpacing: "0.05em"
  code:
    fontFamily: "Fira Code, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: "1.125rem"
rounded:
  sm: "6px"
  md: "10px"
  lg: "13px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  panel:
    backgroundColor: "{colors.surface-dark}"
    rounded: "{rounded.lg}"
    padding: "16px"
  well:
    backgroundColor: "{colors.well-dark}"
    rounded: "{rounded.md}"
    padding: "12px"
  button-primary:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.on-fill-dark}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.focus-dark}"
    textColor: "{colors.on-fill-dark}"
  kpi-tile:
    backgroundColor: "{colors.surface-dark}"
    rounded: "{rounded.lg}"
    padding: "16px"
  nav-top:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.ink-dark}"
    height: "56px"
  input:
    backgroundColor: "{colors.well-dark}"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
---

# Design System: Zephyrus

## 1. Overview

**Creative North Star: "The Operations Bridge"**

Zephyrus is the bridge of a ship the size of a hospital: a calm,
instrument-dense surface where a charge nurse, a bed manager and a CMO read
the same truth at different altitudes. It is **dark by default** because that
is where it lives: on wall displays and shared workstations, glanced at during
a surge and studied in a Monday review. The design serves the workflow and
never performs over it.

The visual system is **Aetheris**, shared with Medgnosis and Aurora. The
source is `Medgnosis/apps/web/src/styles/`; Zephyrus uses the contrast
corrections made in the Aurora port, because several Medgnosis values fail
WCAG 2.2 AA as text. Two themes carry the same structure: **Clinical
Obsidian** (dark) and **Daylight Ceramic** (light).

Every screen answers four questions: what needs action now, why, who owns it,
and what happens next.

This system rejects four things, carried from the product brief: the **legacy
hospital EHR** (dense gray grids, tiny toolbars, 1998 chrome); **consumer
SaaS** styling (playful gradients, blobby illustration, emoji, hero-metric
cards); the **alarm-fatigue dashboard** (everything red and urgent at once);
and the **generic admin template** (identical card grids with no point of
view).

**Key characteristics**
- Dark-default, dual-theme. Light mirrors the same structure.
- Depth has meaning: raised means act or group, inset means input or data.
- One interactive colour. Status is a scarce, redundant signal.
- 15px body text, 12px floor, 4px spacing grid, tabular figures.
- A hospital's brand appears in five named places and nowhere else.

## 2. Colors

Tokens live in `resources/css/tokens-dark.css` and `tokens-light.css` as CSS
variables and in `tailwind.config.js` as the `healthcare-*` palette. The two
must hold the same values. Each Tailwind key has a light value and a `-dark`
pair, always used together: `bg-healthcare-surface dark:bg-healthcare-surface-dark`.

### Surfaces
| Role | Tailwind key | Dark | Light |
|---|---|---|---|
| Canvas (page) | `healthcare-background` | `#0b1017` | `#e8edf3` |
| Raised surface | `healthcare-surface` | `#111822` | `#f2f5f9` |
| Elevated (menus, selected, modals) | `healthcare-surface-elevated` | `#161f2c` | `#f8fafd` |
| Hover | `healthcare-hover` | `#1a2535` | `#ffffff` |
| Inset well | `healthcare-well` | `#0a0f16` | `#e3e9f1` |

### Text
| Role | Tailwind key | Dark | Light |
|---|---|---|---|
| Primary | `healthcare-text-primary` | `#eaf2fb` | `#101d2e` |
| Secondary | `healthcare-text-secondary` | `#b3c6db` | `#354c66` |
| Muted (captions) | `healthcare-text-muted` | `#9ab0c7` | `#435972` |

### Borders
| Role | Tailwind key | Dark | Light |
|---|---|---|---|
| Hairline, non-interactive | `healthcare-border` | `#2b3746` | `#ccd3db` |
| Control edge, 3:1 | `healthcare-border-control` | `#637f9e` | `#687e97` |

### Interaction
| Role | Tailwind key | Dark | Light |
|---|---|---|---|
| Primary action, links | `healthcare-primary` | `#38bdf8` | `#006397` |
| Primary hover | `healthcare-primary-hover` | `#7dd3fc` | `#004c79` |
| Text on a solid fill | `healthcare-on-fill` | `#091018` | `#ffffff` |
| Focus ring | `healthcare-focus` | `#7dd3fc` | `#005896` |

### Status (the four-colour vocabulary)
Each status travels with an arrow, icon or label. Never colour alone.
| Meaning | Tailwind key | Dark | Light |
|---|---|---|---|
| Optimal, on plan | `healthcare-success` | `#2ee6a6` | `#00583f` |
| Caution, slipping | `healthcare-warning` | `#f5b041` | `#774100` |
| Critical, a real breach | `healthcare-critical` | `#ff8295` | `#a50f39` |
| Information, completed | `healthcare-info` | `#54c9ff` | `#005683` |

Violet (`healthcare-purple`), teal and orange are categorical series colours
for charts. They never mean severity.

### Named rules
**The Earned-Red Rule.** Critical is the most expensive ink in the system. It
appears only for a genuine breach or critical acuity. If everything is red,
nothing is.

**The Status-Never-Alone Rule.** No state is communicated by colour alone, so
the meaning survives colour blindness and a greyscale wall display.

**The On-Fill Rule.** Dark-theme fills are light, so the text on a solid
primary or status fill is `text-healthcare-on-fill dark:text-healthcare-on-fill-dark`.
`text-white` on a themed fill is wrong in dark.

**The One-System Rule.** There is one palette. The earlier crimson and gold
layer and the blue/slate palette are retired. Do not reintroduce either, and
do not name a colour that is not a token.

## 3. Hospital branding

A hospital can set a name, light and dark logos, a compact mark and one brand
colour (optionally a second) per Organization, with an optional Facility
override. The shell exposes it as `--brand-accent`.

**Brand appears only in:** the top-bar logo area, the sign-in page, the thin
accent line under the top bar, the active navigation marker, and report and
export headers.

**Brand never affects:** status or alert colours, charts, clinical data,
primary or destructive buttons, focus rings, body text, surfaces or shadows.

Light and dark variants are derived for contrast. If a brand colour is too
close to a status colour, the accent falls back to neutral and the colour
stays in the logo. With no brand set, the Zephyrus identity shows.

## 4. Typography

**Family:** Inter for everything. **Fira Code** for identifiers and codes
only (encounter ids, order numbers). Both are bundled with the app; there are
no third-party font requests. Figures use `tabular-nums`.

Weights are 400, 500 and 600. 700 is loaded but reserved; `font-bold` stays
banned so emphasis comes from size and placement.

| Step | Class | Size / line |
|---|---|---|
| Label, caption (floor) | `text-xs` | 12 / 16 |
| Dense table text | `text-sm` | 13 / 18 |
| Body | `text-base` | 15 / 22 |
| Title | `text-lg` | 16 / 24 |
| Headline | `text-2xl` | 22 / 28 |
| Display | `text-3xl` | 28 / 34 |

**The 12px Floor.** Nothing renders under 12px on a desktop. There is no
`text-[Npx]` exception. Wall displays scale the whole root up; they do not
get smaller captions.

**The Tabular Rule.** Every metric, count, time and percentage uses
`tabular-nums` so live values do not jitter.

**The Functional-Label Rule.** Uppercase tracked labels are data labels on
tiles, columns and axes. They are not decorative eyebrows above sections.

**One duration format.** `6 hr 10 min`, `45 min`, `12 days`. Never seconds on
an operational screen, never hours past 72. The one exception is a value
measured in seconds that is under a minute (`12 sec ago`). `lib/duration.ts`
is the only place this is implemented.

## 5. Elevation

Depth says what a thing is.

- **Raised** (`shadow-raised`, `shadow-raised-sm`): something you act on, or
  a group of related content. Panels, cards, buttons.
- **Inset** (`shadow-inset`): an input, a track or a data well. Fields,
  segmented-control tracks, progress tracks, table wells.
- **Float** (`shadow-float`): menus, dialogs and tooltips only.

**The Never-Shadow-Alone Rule.** Every raised or inset element also has a
border. Anything interactive uses the control edge (`healthcare-border-control`),
which holds 3:1. Selection is shown by a lift out of an inset track plus a
visible marker (a bar or a start border) plus `aria-selected` or
`aria-current`; never by colour or depth alone.

**No nested lift.** A raised surface inside a raised surface steps down to
inset or flat.

**Opaque only.** No `backdrop-filter`, no translucent panels. The sign-in
pages keep their own approved look.

The stock Tailwind shadow names resolve to this system (`shadow-sm` is
raised-sm, `shadow-lg` is float), so older markup matches.

## 6. Components

### Surface (`Components/ui/Surface.tsx`)
The one surface primitive. `elevation="raised" | "inset" | "flat"`, default
raised. `interactive` upgrades the edge to the control border and adds hover
lift. `Card`, `Panel` and `MetricCard` delegate to it.

### Buttons
- **Primary:** solid `healthcare-primary`, on-fill text, 36px, `rounded-md`.
  One per view.
- **Secondary:** raised, elevated surface, control border.
- **Quiet:** no fill at rest, hover tint.
- **Destructive:** asks for a reason or a confirmation. Never one click
  beside a routine action.
- **Pressed or selected:** drops into an inset well.

### KPI tile
Built on Surface. Status is redundant: value colour, a trajectory arrow, a
label, and an inline source or as-of badge. A missing value reads
"Not recorded", never 0.

### Fields
Inset wells with the control border. Focus tightens the ring to the edge.
Errors carry a message, never colour alone.

### Top bar
Sticky 56px opaque bar. Logo area (Zephyrus mark, then the hospital's logo
when set), a centred segmented control for Cockpit, Workspaces and Study,
then search, theme and account. The line under the bar and the marker under
the current section carry `--brand-accent`. Styles: `resources/css/components/shell.css`.

### Focus
One definition in `resources/css/components/focus.css`: a 2px ring in
`--focus` with a 2px offset, `Highlight` in forced colours. Never remove an
outline without replacing it.

## 7. Do's and Don'ts

### Do
- **Do** answer what needs action now, why, who owns it and what happens next.
- **Do** use raised for actions and groups, inset for inputs and data.
- **Do** give every control a visible edge, a focus state and a selected state.
- **Do** ration status colour and pair it with an arrow, icon or label.
- **Do** use on-fill text on solid fills.
- **Do** show an as-of time and the data's origin on every operational figure,
  and label simulated values where they appear.
- **Do** honour `prefers-reduced-motion`, `prefers-contrast` and forced colours.

### Don't
- **Don't** look like a legacy EHR, a consumer SaaS product, an alarm-fatigue
  dashboard or a generic admin template.
- **Don't** signal anything with a shadow, a colour or a position alone.
- **Don't** use `backdrop-filter`, gradient text or decorative side stripes.
- **Don't** let a hospital brand colour reach status, charts, buttons, focus,
  text or surfaces.
- **Don't** render text under 12px or print raw seconds.
- **Don't** add a colour, shadow or font that is not a token.

## 8. Documented exceptions

- **Sign-in pages** (`Pages/Auth/*`, `Components/Auth/*`, `auth.css`) keep
  their approved look. Branding adds a logo slot only.
- **Patient Flow 4D Navigator** is a dark-only wall instrument with full
  motion and its own overlay palette.
- **`Pages/Design/*`** is a swatch gallery.
- **Categorical chart palettes** and data-driven dynamic classes are not
  status colours.
