# Process Statistics and Optimization: measures to define first
23 December 2026 · Part of [role-aware workspaces, section D](persona-glass-2026-12-23.md) · Status: proposed, nothing built

Two tabs on Improvement → Process, Statistics and Optimization, led to "coming soon" pages. They are removed. This document says what each needs before it returns.

## What the page shows today

The Process Maps and Variants tabs draw sample files, not hospital records. They appear only when `DEMO_MODE` is on, labeled as sample data. Without it the page says that no process evidence is connected. Neither tab can supply numbers for the measures below.

Mined process maps from recorded events already exist in the Patient-Flow Arena (`/analytics/arena`). Before building here, decide whether these measures belong there instead. **Recommendation: build them there,** because that page already has the event log and its review workflow, and leave Improvement → Process as a link to it.

## 1. Elapsed-time distribution

**Question it answers:** how long does this step take, and how long do the slowest patients wait?

| Step | Starts | Stops | Can be measured now? |
|---|---|---|---|
| ED arrival to provider | `ed_visits.arrived_at` | `provider_seen_at` | Yes |
| ED admit decision to bed assigned | `ed_visits.admit_decision_at` | `bed_assigned_at` | Yes |
| Transport request to completed | `transport_requests.requested_at` | `completed_at` | Yes |
| Bed cleaning request to completed | `evs_requests.requested_at` | `completed_at` | Yes |
| Barrier opened to resolved | `barriers.opened_at` | `resolved_at` | Yes |
| Bed request to bed assigned, all sources | `bed_requests.created_at` | `bed_placement_decisions.created_at`, accepted or edited | Partly. Only placements decided in Zephyrus have a time. Others show as excluded |
| Discharge order to departure | none recorded | `encounters.discharged_at` | No. The order time is not stored |

All tables are in the `prod` schema.

**What to show for each step**
- The number of completed cases (n), the median, and the 90th percentile.
- The number still open, with the age of the oldest. Open cases are not in the percentiles, so a growing backlog would otherwise look like good performance.
- The number excluded and why: missing start, missing stop, or stop before start.
- The period, the units included, and the time of the latest record.

**Sample size**
- Under 10 completed cases: show n and the individual times. No median or percentile.
- 10 to 29: show the median, and mark it "small sample". No 90th percentile.
- 30 or more: show both.

These cut-offs are proposals. The improvement lead should confirm them before anyone builds to them.

## 2. Bottleneck comparison

**Question it answers:** which step, or which unit, adds the most delay compared with a period we chose?

- Compare the same step over two periods of equal length, or two units over one period. Do not rank different steps against each other by minutes: a long step is not necessarily a slow one.
- Show n, median and 90th percentile for both sides, plus the difference in medians with a 95% interval (bootstrap). Without an interval, call it "difference", never "improvement" or "worsening".
- Both sides need at least 30 completed cases. Otherwise the page says how many more are needed.
- State the mix of cases on both sides (priority, unit, time of day). A change in mix can look like a change in performance.
- Do not state a cause, a projected gain or a confidence percentage. Those belong to a PDSA cycle with a stated prediction.

## 3. Evidence behind each figure

Every median, percentile and count opens the list of cases that produced it, with start, stop, elapsed time, unit and exclusion reason. The list uses the same query as the figure, and its row count equals n. Access follows the existing rules for patient-level detail. From a comparison, "Start a PDSA draft" opens the existing form with the step, period and both sample sizes filled in. Nothing is saved until the person submits it.

## 4. Tests required before either tab returns

| Case | Expected |
|---|---|
| No records at all | "No completed cases in this period". No zero, no chart |
| Records but no completed cases | Open count and oldest age only |
| 9, 10, 29 and 30 completed cases | The sample-size rules above, at each boundary |
| Stop before start, or start in the future | Excluded and counted as excluded |
| Period crossing midnight and the clock change | Elapsed time is correct |
| Source not updated within its limit | Figures shown with the stale notice |
| Failed refresh | Last figures kept, with the failure stated |
| Drill from any figure | Row count equals n |
| Account without patient-detail access | Totals only |

## Decisions needed

1. Improvement lead: build these in the Patient-Flow Arena, or here?
2. Improvement lead: are the sample-size cut-offs of 10 and 30 acceptable?
3. Data owner: can the discharge order time, and the assignment time of beds placed outside Zephyrus, be recorded? Without them, one of the seven steps cannot be measured and one is incomplete.
