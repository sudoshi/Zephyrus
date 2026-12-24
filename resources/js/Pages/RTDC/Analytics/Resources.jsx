import React, { useMemo } from 'react';
import { usePage } from '@inertiajs/react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { Section, MetricGrid, Panel, EmptyState, metric, STATUS_VAR } from '@/Components/system';
import BarChart from '@/Components/Dashboard/Charts/BarChart';

// Resource Analytics rebuilt on the gold-standard design system: the KPI wall is
// one MetricGrid of KpiTiles; the staffing chart and the gaps/requests tables
// live in Panels under Section headers, with status cells coloured via
// STATUS_VAR. All values are server-computed live props (ResourceAnalyticsService);
// the page renders empty states rather than fabricating data.

// Gap status → the status vocabulary. An unlisted status reads as unknown.
const GAP_STATUS = {
    critical: { level: 'critical', label: 'Critical' },
    warning: { level: 'warning', label: 'At risk' },
    success: { level: 'success', label: 'Balanced' },
    neutral: { level: 'neutral', label: 'Unknown' },
};

const NO_PLANS = "No staffing plans recorded for today's day shift";

// Request priority → status level. STAT/critical escalate to critical, urgent/
// high to warning, routine to info.
const PRIORITY_STATUS = {
    stat: 'critical',
    critical: 'critical',
    urgent: 'warning',
    high: 'warning',
    routine: 'info',
};

export default function Resources() {
    const { props } = usePage();
    const kpis = props.kpis ?? null;
    const staffingByUnit = props.staffingByUnit ?? [];
    const gaps = props.gaps ?? [];
    const openRequests = props.openRequests ?? [];

    // Required vs present headcount per unit. Worst-coverage units lead the
    // payload; cap the bar chart to the 12 most stretched so it stays legible.
    const chartUnits = useMemo(() => staffingByUnit.slice(0, 12), [staffingByUnit]);

    const staffingChartData = useMemo(
        () => ({
            labels: chartUnits.map((u) => u.unit),
            datasets: [
                {
                    label: 'Required',
                    data: chartUnits.map((u) => u.required),
                    backgroundColor: 'var(--info)',
                    borderRadius: 4,
                    barPercentage: 0.7,
                    categoryPercentage: 0.7,
                },
                {
                    label: 'Present',
                    data: chartUnits.map((u) => u.present),
                    backgroundColor: 'var(--success)',
                    borderRadius: 4,
                    barPercentage: 0.7,
                    categoryPercentage: 0.7,
                },
            ],
        }),
        [chartUnits]
    );

    const chartOptions = useMemo(
        () => ({
            plugins: { legend: { display: true, position: 'top' } },
        }),
        []
    );

    if (!kpis) {
        return (
            <RTDCPageLayout
                title="Resource Analytics"
                subtitle="Staffing ratios, coverage gaps, and bed allocation across the house"
            >
                <Panel className="p-4">
                    <EmptyState message="No resource data available." icon="heroicons:user-group" />
                </Panel>
            </RTDCPageLayout>
        );
    }

    const coverage = kpis.staffCoverage;
    const tracked = kpis.unitsTracked ?? 0;
    const total = kpis.unitsTotal ?? tracked;
    const everyUnitTracked = tracked >= total;
    const scope = `${everyUnitTracked ? tracked : `${tracked} of ${total}`} ${total === 1 ? 'unit' : 'units'} with a staffing plan today`;
    // Zero problems is only good news when every unit has a plan to check.
    const clearStatus = everyUnitTracked ? 'success' : 'neutral';

    // An unknown value shows a dash in neutral, with no gauge or target.
    const tile = (value, status, input) => (value == null
        ? metric({ ...input, unit: undefined, target: null, value: 0, display: '—', status: 'neutral', caption: input.missing })
        : metric({ ...input, value: Number(value), status: status(value) }));

    const kpiMetrics = [
        tile(coverage, (v) => (v < 85 ? 'critical' : v < 95 ? 'warning' : clearStatus), {
            key: 'staff-coverage', label: 'Staff Coverage', unit: '%', target: 95,
            caption: `${kpis.staffPresent} present of ${kpis.staffRequired} required · ${scope}`,
            missing: tracked === 0 ? NO_PLANS : 'No required headcount recorded',
            definition: 'Present staff as a share of required headcount across units with a day-shift plan today.',
        }),
        tile(kpis.unitsShort, (v) => (v > 0 ? 'warning' : clearStatus), {
            key: 'units-short', label: 'Units Short-Staffed', goodWhenDown: true, target: 0,
            caption: `of ${scope}`, missing: NO_PLANS,
            definition: "Units below their required headcount for today's day shift.",
        }),
        tile(kpis.ratioBreaches, (v) => (v > 0 ? 'critical' : clearStatus), {
            key: 'ratio-breaches', label: 'RN Ratio Breaches', goodWhenDown: true, target: 0,
            caption: 'Units over their patient-per-RN target',
            missing: tracked === 0 ? NO_PLANS : 'No RN ratio target recorded',
            definition: 'Units exceeding their target patient-to-RN ratio, or with patients and no RN present.',
        }),
        tile(kpis.bedsAvailable, () => 'info', {
            key: 'beds-available', label: 'Beds Available',
            caption: `${kpis.bedOccupancy}% house occupancy`, missing: 'No beds recorded',
            definition: 'Clean, immediately assignable beds house-wide.',
        }),
    ];

    return (
        <RTDCPageLayout
            title="Resource Analytics"
            subtitle="Staffing ratios, coverage gaps, and bed allocation across the house"
        >
            <div className="flex flex-col gap-5">
                <Section
                    title="Staffing & capacity"
                    icon="heroicons:user-group"
                    summary={tracked === 0 ? NO_PLANS : `${coverage == null ? 'Coverage unknown' : `${coverage}% coverage`} · ${kpis.unitsShort} of ${tracked} units short`}
                >
                    <MetricGrid metrics={kpiMetrics} />
                </Section>

                <Section
                    title="Staffing by Unit — Required vs Present"
                    icon="heroicons:chart-bar"
                    summary={chartUnits.length > 0 ? `Day-shift headcount for the ${chartUnits.length} most stretched units` : 'Day-shift headcount'}
                >
                    <Panel className="p-4">
                        {chartUnits.length === 0 ? (
                            <EmptyState message={NO_PLANS} icon="heroicons:chart-bar" />
                        ) : (
                            <div className="h-80">
                                <BarChart data={staffingChartData} options={chartOptions} />
                            </div>
                        )}
                    </Panel>
                </Section>

                <Section
                    title="Resource Gaps"
                    icon="heroicons:exclamation-triangle"
                    summary="Units with a staffing shortfall, RN-ratio breach, or no open beds"
                >
                    <Panel className="p-4">
                        {gaps.length === 0 ? (
                            <EmptyState
                                message={tracked === 0 ? NO_PLANS : `No gaps in the ${scope}`}
                                icon={tracked > 0 && everyUnitTracked ? 'heroicons:check-circle' : 'heroicons:information-circle'}
                            />
                        ) : (
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                        <th className="px-3 py-2">Unit</th>
                                        <th className="px-3 py-2">Type</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Present / Sched / Req</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Coverage</th>
                                        <th className="px-3 py-2 text-right tabular-nums">RN Ratio</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Beds Open</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Turnover</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Blocked</th>
                                        <th className="px-3 py-2">Driver</th>
                                        <th className="px-3 py-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {gaps.map((g) => {
                                        const gap = GAP_STATUS[g.status] || GAP_STATUS.neutral;
                                        return (
                                            <tr
                                                key={g.unitId}
                                                className="border-t border-healthcare-border dark:border-healthcare-border-dark"
                                            >
                                                <td className="px-3 py-2">
                                                    <span className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                        {g.unit}
                                                    </span>
                                                    <span className="ml-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                        {g.unitName}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {g.type}
                                                </td>
                                                <td
                                                    className="px-3 py-2 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                                                    title={g.minimumSafe != null ? `Minimum safe: ${g.minimumSafe}` : undefined}
                                                >
                                                    <span
                                                        style={{
                                                            color:
                                                                g.minimumSafe != null && g.present < g.minimumSafe
                                                                    ? STATUS_VAR.critical
                                                                    : undefined,
                                                        }}
                                                    >
                                                        {g.present}
                                                    </span>
                                                    {' / '}
                                                    {g.scheduled ?? '—'} / {g.required}
                                                </td>
                                                <td
                                                    className="px-3 py-2 text-right tabular-nums font-medium"
                                                    style={{
                                                        color:
                                                            g.coverage == null
                                                                ? undefined
                                                                : g.coverage < 85
                                                                ? STATUS_VAR.critical
                                                                : g.coverage < 95
                                                                  ? STATUS_VAR.warning
                                                                  : undefined,
                                                    }}
                                                >
                                                    {g.coverage == null ? '—' : `${g.coverage}%`}
                                                </td>
                                                <td
                                                    className="px-3 py-2 text-right tabular-nums"
                                                    style={{ color: g.ratioBreach ? STATUS_VAR.warning : undefined }}
                                                >
                                                    {g.actualRatio != null ? `${g.actualRatio} / ${g.ratioTarget}` : g.ratioBreach ? 'No RN present' : '—'}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                    {g.bedsAvailable ?? '—'}
                                                </td>
                                                <td className={`px-3 py-2 text-right tabular-nums ${(g.bedsTurnover ?? 0) > 0 ? 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark' : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'}`}>
                                                    {g.bedsTurnover ?? '—'}
                                                </td>
                                                <td className={`px-3 py-2 text-right tabular-nums ${(g.bedsBlocked ?? 0) > 0 ? 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark' : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'}`}>
                                                    {g.bedsBlocked ?? '—'}
                                                </td>
                                                <td className="px-3 py-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {g.driver}
                                                </td>
                                                <td
                                                    className="px-3 py-2 text-xs font-semibold"
                                                    style={{ color: STATUS_VAR[gap.level] }}
                                                >
                                                    {gap.label}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </Panel>
                </Section>

                <Section
                    title="Open Staffing Requests"
                    icon="heroicons:clipboard-document-list"
                    summary="Outstanding fill-gap requests awaiting sourcing"
                >
                    <Panel className="p-4">
                        {openRequests.length === 0 ? (
                            <EmptyState message="No open staffing requests." icon="heroicons:clipboard-document-list" />
                        ) : (
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                        <th className="px-3 py-2">Unit</th>
                                        <th className="px-3 py-2">Role</th>
                                        <th className="px-3 py-2 text-right tabular-nums">Headcount</th>
                                        <th className="px-3 py-2">Shift</th>
                                        <th className="px-3 py-2">Needed By</th>
                                        <th className="px-3 py-2">Owner</th>
                                        <th className="px-3 py-2">Priority</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {openRequests.map((r) => {
                                        const priorityKey = (r.priority || 'routine').toLowerCase();
                                        const priorityLevel = PRIORITY_STATUS[priorityKey] || 'info';
                                        return (
                                            <tr
                                                key={r.id}
                                                className="border-t border-healthcare-border dark:border-healthcare-border-dark"
                                            >
                                                <td className="px-3 py-2 font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                    {r.unit}
                                                </td>
                                                <td className="px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {r.role}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                    {r.headcount}
                                                </td>
                                                <td className="px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {r.shift}
                                                    {r.shiftDate ? ` · ${r.shiftDate}` : ''}
                                                </td>
                                                <td className="px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {r.neededBy || '—'}
                                                </td>
                                                <td className="px-3 py-2 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                    {r.owner ?? 'Not assigned'}
                                                </td>
                                                <td
                                                    className="px-3 py-2 text-xs font-semibold capitalize"
                                                    style={{ color: STATUS_VAR[priorityLevel] }}
                                                >
                                                    {priorityKey}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </Panel>
                </Section>
            </div>
        </RTDCPageLayout>
    );
}
