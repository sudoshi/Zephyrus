import React, { useMemo } from 'react';
import { Head, usePage } from '@inertiajs/react';
import {
    ComposedChart,
    BarChart as RechartsBarChart,
    Bar,
    Line,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from 'recharts';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import LineChart from '@/Components/Dashboard/Charts/LineChart';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import { useDarkMode, HEALTHCARE_COLORS } from '@/hooks/useDarkMode';

// Resource Planning rebuilt on the gold-standard design system: the KPI wall is
// one MetricGrid of KpiTiles (status + target + forecast sparkline), the forecast
// charts live in Panels under Section headers. Values are server-computed; empty
// states render rather than fabricating data.

const ResourcePlanning = () => {
    const { resourcePlan } = usePage().props;
    const [isDarkMode] = useDarkMode();

    const plan = resourcePlan ?? { metrics: {}, series: [], requirements: [], byMonth: [], hasData: false };
    const metrics = plan.metrics ?? {};
    const series = plan.series ?? [];
    const requirements = plan.requirements ?? [];
    const byMonth = plan.byMonth ?? [];
    const hasData = Boolean(plan.hasData);

    const theme = HEALTHCARE_COLORS[isDarkMode ? 'dark' : 'light'];
    const gridColor = theme.border;
    const axisColor = theme.text;
    const surfaceColor = theme.surface;

    const reqStaff = metrics.requiredStaff ?? {};
    const reqRooms = metrics.requiredRooms ?? {};
    const projUtil = metrics.projectedUtilization ?? {};
    const reqHours = metrics.requiredOrHours ?? {};

    // Real projected OR-hours trajectory from the forecast series (actual where
    // present, otherwise projected). Only emitted when ≥2 points exist.
    const orHoursTrajectory = useMemo(() => {
        const pts = (series || [])
            .map((p) => {
                const v = p.forecast ?? p.actual;
                return typeof v === 'number' ? v : null;
            })
            .filter((v) => v !== null);
        return pts.length >= 2 ? pts : null;
    }, [series]);

    // Real projected staff/room trajectories from the monthly plan.
    const staffTrajectory = useMemo(() => {
        const pts = (byMonth || []).map((m) => m.staff).filter((v) => typeof v === 'number');
        return pts.length >= 2 ? pts : null;
    }, [byMonth]);
    const roomsTrajectory = useMemo(() => {
        const pts = (byMonth || []).map((m) => m.rooms).filter((v) => typeof v === 'number');
        return pts.length >= 2 ? pts : null;
    }, [byMonth]);

    const formatOrHours = (value) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })} OR-hr`;
    const change = (card, format = String) => {
        const delta = Math.round((card.value - card.previousValue) * 10) / 10;
        return `${delta > 0 ? '+' : ''}${format(delta)} vs. ${plan.comparedWith}`;
    };

    // A missing projection is unknown, so it gets no zero, target or status colour.
    const tile = ({ key, label, definition }, card, known) => metric(card.value == null
        ? { key, label, definition, value: 0, display: '—', status: 'neutral', caption: 'No case history recorded' }
        : { key, label, definition, value: card.value, ...known() });

    const kpiMetrics = [
        tile({
            key: 'required-staff',
            label: 'Required Staff (estimate)',
            definition: `Projected required rooms times a planning ratio of ${plan.staffPerRoom} staff per room. How many staff are available is not recorded here.`,
        }, reqStaff, () => ({
            status: 'info',
            trajectory: staffTrajectory,
            caption: `${change(reqStaff)} · ${plan.staffPerRoom} staff per required room`,
        })),
        tile({
            key: 'required-rooms',
            label: 'Required Rooms',
            definition: 'Projected operating rooms needed for the forecast case volume, compared with the rooms that have recorded cases.',
        }, reqRooms, () => ({
            status: reqRooms.value > reqRooms.available ? 'warning' : 'info',
            target: reqRooms.available,
            targetDisplay: `${reqRooms.available} in use`,
            trajectory: roomsTrajectory,
            caption: `${change(reqRooms)} · ${reqRooms.available} rooms with recorded cases`,
        })),
        tile({
            key: 'projected-utilization',
            label: 'Projected Room Utilization',
            definition: 'Projected OR-hours over a 10-hour day, 21 days a month, in every room with recorded cases. Target 80%.',
        }, projUtil, () => ({
            unit: '%',
            status: projUtil.value >= 90 ? 'critical' : projUtil.value >= 75 ? 'success' : 'warning',
            target: 80,
            caption: change(projUtil, (v) => `${v} pts`),
        })),
        tile({
            key: 'required-or-hours',
            label: 'Required OR-Hours',
            definition: 'Projected operating-room hours for the forecast case volume.',
        }, reqHours, () => ({
            display: formatOrHours(reqHours.value),
            status: 'info',
            trajectory: orHoursTrajectory,
            caption: change(reqHours, formatOrHours),
        })),
    ];

    return (
        <DashboardLayout>
            <Head title="Resource Planning - ZephyrusOR" />
            <PageContentLayout
                title="Resource Planning"
                subtitle="Projected OR demand from recorded case history"
            >
                <div className="flex flex-col gap-5">
                    <Section
                        title="Resource outlook"
                        icon="heroicons:users"
                        summary="Next month's projection vs. the last recorded month"
                    >
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <Section
                        title="Resource requirements"
                        icon="heroicons:clock"
                        summary="Realized vs projected OR-hours"
                        actions={plan.projectionMethod ? (
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{plan.projectionMethod}</span>
                        ) : undefined}
                    >
                        <Panel className="p-4">
                            {hasData && series.length > 0 ? (
                                <div className="h-[350px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart data={series} margin={{ top: 20, right: 30, left: 10, bottom: 30 }}>
                                            <defs>
                                                <linearGradient id="rpBand" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor={HEALTHCARE_COLORS.info} stopOpacity={0.18} />
                                                    <stop offset="100%" stopColor={HEALTHCARE_COLORS.info} stopOpacity={0.02} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} strokeOpacity={isDarkMode ? 0.25 : 1} />
                                            <XAxis
                                                dataKey="label"
                                                tick={{ fill: axisColor, fontSize: 12 }}
                                                angle={-30}
                                                textAnchor="end"
                                                height={50}
                                            />
                                            <YAxis
                                                tick={{ fill: axisColor, fontSize: 12 }}
                                                tickFormatter={(value) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                                                width={56}
                                                label={{ value: 'OR-hours / mo', angle: -90, position: 'insideLeft', style: { fill: axisColor, fontSize: 12 } }}
                                            />
                                            <Tooltip
                                                contentStyle={{ backgroundColor: surfaceColor, borderColor: gridColor, color: axisColor, borderRadius: 8 }}
                                                labelStyle={{ color: axisColor }}
                                                formatter={(value, name) => [formatOrHours(value), name]}
                                            />
                                            <Legend wrapperStyle={{ fontSize: 12, color: axisColor }} />
                                            {/* Confidence band: upper as filled area, lower masks it back to baseline */}
                                            <Area type="monotone" dataKey="upper" name="Upper bound" stroke="none" fill="url(#rpBand)" connectNulls />
                                            <Area type="monotone" dataKey="lower" name="Lower bound" stroke="none" fill={surfaceColor} fillOpacity={1} connectNulls />
                                            <Line type="monotone" dataKey="actual" name="Realized OR-hours" stroke={HEALTHCARE_COLORS.success} strokeWidth={3} dot={{ r: 3 }} connectNulls />
                                            <Line type="monotone" dataKey="forecast" name="Projected OR-hours" stroke={HEALTHCARE_COLORS.info} strokeWidth={3} strokeDasharray="6 4" dot={{ r: 3 }} connectNulls />
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <EmptyState message="No forecast data available yet" icon="heroicons:presentation-chart-line" />
                            )}
                        </Panel>
                    </Section>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Section
                            title="Room capacity outlook"
                            icon="heroicons:building-office-2"
                            summary="Projected required rooms vs. rooms with recorded cases"
                        >
                            <Panel className="p-4">
                                {hasData && requirements.length > 0 ? (
                                    <LineChart
                                        data={requirements.map((r) => ({ date: r.date, demand: r.demand, capacity: r.capacity }))}
                                        height={350}
                                        criticalThreshold={0}
                                        warningThreshold={1}
                                        ariaLabel="Projected required rooms versus rooms with recorded cases"
                                    />
                                ) : (
                                    <EmptyState message="No forecast data available yet" icon="heroicons:building-office-2" />
                                )}
                            </Panel>
                        </Section>

                        <Section
                            title="Projected staff & rooms"
                            icon="heroicons:chart-bar-square"
                            summary="Required rooms by month, and staff estimated from them"
                        >
                            <Panel className="p-4">
                                {hasData && byMonth.length > 0 ? (
                                    <div className="h-[350px]">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <RechartsBarChart data={byMonth} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} strokeOpacity={isDarkMode ? 0.25 : 1} vertical={false} />
                                                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} />
                                                <YAxis tick={{ fill: axisColor, fontSize: 12 }} width={44} />
                                                <Tooltip
                                                    cursor={{ fill: gridColor, fillOpacity: 0.15 }}
                                                    contentStyle={{ backgroundColor: surfaceColor, borderColor: gridColor, color: axisColor, borderRadius: 8 }}
                                                    labelStyle={{ color: axisColor }}
                                                    formatter={(value, name) => [`${value}`, name]}
                                                />
                                                <Legend wrapperStyle={{ fontSize: 12, color: axisColor }} />
                                                <Bar dataKey="staff" name="Required staff (estimate)" fill={HEALTHCARE_COLORS.info} radius={[4, 4, 0, 0]} maxBarSize={36} />
                                                <Bar dataKey="rooms" name="Required rooms" fill={HEALTHCARE_COLORS.success} radius={[4, 4, 0, 0]} maxBarSize={36} />
                                            </RechartsBarChart>
                                        </ResponsiveContainer>
                                    </div>
                                ) : (
                                    <EmptyState message="No forecast data available yet" icon="heroicons:chart-bar-square" />
                                )}
                            </Panel>
                        </Section>
                    </div>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default ResourcePlanning;
