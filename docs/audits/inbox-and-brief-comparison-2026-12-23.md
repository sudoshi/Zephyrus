# Action inbox and executive brief compared
24 December 2026 · Part of [role-aware workspaces, section E](../plans/persona-glass-2026-12-23.md) · Branch `feature/persona-glass`

Two tasks each appear on two screens. This compares them field by field, says which screen owns the task, and lists the figures that should or should not match.

**Result:** keep all four screens. Each pair now reads one source. Six figures were compared with the command center or the transport board: four match, and two measure different things and need clearer names.

## Action inbox

| | Command center → Action inbox | Agent Inbox page (`/ops/agent-inbox`) |
|---|---|---|
| Purpose | Decide | Inspect |
| Source | `GET /api/ops/agent-inbox`, one shared query | The same query |
| Pending approvals | List with title and risk | Count and list |
| Evidence (scope, reason, expected effect) | Shown before a decision | Not shown |
| Approve or reject | Yes, after opening the evidence | No. Points to the command center |
| Active actions | List | Counts of active, assigned and overdue, plus list |
| Agents and their last run | No | Yes, including checks and safety events |
| Failed load | "Approvals unavailable", with retry | Counts show a dash, with retry |

A decision refreshes both screens. The Opportunity Portfolio (`/analytics/opportunities`) and the Patient-Flow Arena can also reach the same approvals; the server applies one set of rules to all of them.

**Owner of the decision:** the command center inbox.

## Executive brief

| | Command center, Executive view | Executive Brief page (`/ops/executive-brief`) |
|---|---|---|
| Composed | When someone asks | On opening, unless linked from the command center |
| Headline and domain status | Yes | Yes |
| Detail for each domain | No | Yes |
| Recommended plan, measured impact | No | Yes |
| Source age, checks | No | Yes |

**Fixed:** "Full brief" used to compose a second brief, which could differ from the one on screen. It now opens the same saved brief.

**Owner of the full task:** the Executive Brief page.

## Do the figures agree?

Tests set up a fixed group of units, patients and trips, then compare the results.

| Figure | Brief | Compared with | Result |
|---|---|---|---|
| Net beds | Available beds minus pending requests | Command center | Match. The brief used to count removed units |
| ED boarders | Admitted, no bed assigned | Command center | Match |
| Pending bed requests | Status pending | Command center | Match, through net beds |
| Transport at risk | Stat or overdue, trip not finished | Transport board | Match. The brief used to drop a trip once it was accepted or dispatched |
| Staffing | People missing from today's plans | Open staffing requests | **Different measures.** A gap can exist with no request |
| Transport volume | At-risk trips | Command center shows waiting time | **Different measures** |

Recommendation cards had a related fault: they counted at most 8 or 12 records, so a card could say 8 boarders when there were 20. They now count all of them.

## Still open

1. **Names.** Call the staffing figure "Planned staffing gap" and the transport figure "Trips at risk" wherever they appear.
2. **Risk scores.** At least five formulas turn occupancy, boarding and demand into a risk or strain level. An operations lead should choose one for the house. Until then, no two screens should be read as the same score.
3. **Confidence.** Recommendations show typed values such as 0.86 that nobody measured. Remove them or replace them with a tested figure.
4. **Who may approve.** Needs an owner's decision, tracked outside this public repository.
