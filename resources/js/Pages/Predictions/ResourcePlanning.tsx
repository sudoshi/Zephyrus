import { useMemo } from 'react';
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
import { chartToken } from '@/Components/Dashboard/Charts/chartTokens';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import type { MetricInput } from '@/Components/system';
import { useDarkMode } from '@/hooks/useDarkMode';

/** One projected figure. Every value is null when no case history is recorded. */
interface PlanCard {
    value: number | null;
    previousValue?: number | null;
    available?: number | null;
}

interface KnownCard extends PlanCard {
    value: number;
    previousValue: number;
}

interface PlanSeriesPoint {
    label: string;
    actual?: number | null;
    forecast?: number | null;
    lower?: number | null;
    upper?: number | null;
}

interface ResourcePlan {
    metrics?: Partial<Record<'requiredStaff' | 'requiredRooms' | 'projectedUtilization' | 'requiredOrHours', PlanCard>>;
    series?: PlanSeriesPoint[];
    requirements?: Array<{ date: string; demand: number; capacity: number | null }>;
    byMonth?: Array<{ month: string; staff: number; rooms: number }>;
    hasData?: boolean;
    staffPerRoom?: number;
    comparedWith?: string;
    projectionMethod?: string | null;
}

const UNKNOWN_CARD: PlanCard = { value: null };

const isKnown = (card: PlanCard): card is KnownCard => card.value != null && card.previousValue != null;

const roomDifference = (required: number, recorded: number | null): string => {
    if (recorded == null) return 'Not recorded';
    if (required > recorded) return `Short by ${required - recorded}`;
    if (required === recorded) return 'None spare';
    return `${recorded - required} spare`;
};

const numbersOrNull = (values: Array<number | null | undefined>): number[] | null => {
    const points = values.filter((value): value is number => typeof value === 'number');
    return points.length >= 2 ? points : null;
};

// Resource Planning rebuilt on the gold-standard design system: the KPI wall is
// one MetricGrid of KpiTiles (status + target + forecast sparkline), the forecast
// charts live in Panels under Section headers. Values are server-computed; empty
// states render rather than fabricating data.

const ResourcePlanning = () => {
    const { resourcePlan } = usePage<{ resourcePlan?: ResourcePlan }>().props;
    const [isDarkMode] = useDarkMode();

    const plan: ResourcePlan = resourcePlan ?? {};
    const metrics = plan.metrics ?? {};
    const series = plan.series ?? [];
    const requirements = plan.requirements ?? [];
    const byMonth = plan.byMonth ?? [];
    const hasData = Boolean(plan.hasData);

    const gridColor = chartToken('border', isDarkMode);
    const axisColor = chartToken('text-secondary', isDarkMode);
    const surfaceColor = chartToken('surface', isDarkMode);
    const infoColor = chartToken('info', isDarkMode);
    const successColor = chartToken('success', isDarkMode);

    const reqStaff = metrics.requiredStaff ?? UNKNOWN_CARD;
    const reqRooms = metrics.requiredRooms ?? UNKNOWN_CARD;
    const projUtil = metrics.projectedUtilization ?? UNKNOWN_CARD;
    const reqHours = metrics.requiredOrHours ?? UNKNOWN_CARD;

    // Real projected OR-hours trajectory from the forecast series (actual where
    // present, otherwise projected). Only emitted when ≥2 points exist.
    const orHoursTrajectory = useMemo(
        () => numbersOrNull(series.map((point) => point.forecast ?? point.actual)),
        [series],
    );

    // Real projected staff/room trajectories from the monthly plan.
    const staffTrajectory = useMemo(() => numbersOrNull(byMonth.map((month) => month.staff)), [byMonth]);
    const roomsTrajectory = useMemo(() => numbersOrNull(byMonth.map((month) => month.rooms)), [byMonth]);

    const formatOrHours = (value: number): string => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })} OR-hr`;
    const change = (card: KnownCard, format: (delta: number) => string = String): string => {
        const delta = Math.round((card.value - card.previousValue) * 10) / 10;
        return `${delta > 0 ? '+' : ''}${format(delta)} vs. ${plan.comparedWith}`;
    };

    // A missing projection is unknown, so it gets no zero, target or status colour.
    const tile = (
        { key, label, definition }: Pick<MetricInput, 'key' | 'label' | 'definition'>,
        card: PlanCard,
        known: (card: KnownCard) => Partial<MetricInput>,
    ) => metric(isKnown(card)
        ? { key, label, definition, value: card.value, ...known(card) }
        : { key, label, definition, value: 0, display: '—', status: 'neutral', caption: 'No case history recorded' });

    const kpiMetrics = [
        tile({
            key: 'required-staff',
            label: 'Required Staff (estimate)',
            definition: `Projected required rooms times a planning ratio of ${plan.staffPerRoom} staff per room. How many staff are available is not recorded here.`,
        }, reqStaff, (card) => ({
            status: 'info',
            trajectory: staffTrajectory,
            caption: `${change(card)} · ${plan.staffPerRoom} staff per required room`,
        })),
        tile({
            key: 'required-rooms',
            label: 'Required Rooms',
            definition: 'Projected operating rooms needed for the forecast case volume, compared with the rooms that have recorded cases.',
        }, reqRooms, (card) => ({
            status: card.available != null && card.value > card.available ? 'warning' : 'info',
            target: card.available ?? null,
            targetDisplay: card.available != null ? `${card.available} in use` : null,
            trajectory: roomsTrajectory,
            caption: card.available != null
                ? `${change(card)} · ${card.available} rooms with recorded cases`
                : change(card),
        })),
        tile({
            key: 'projected-utilization',
            label: 'Projected Room Utilization',
            definition: 'Projected OR-hours over a 10-hour day, 21 days a month, in every room with recorded cases. Target 80%.',
        }, projUtil, (card) => ({
            unit: '%',
            status: card.value >= 90 ? 'critical' : card.value >= 75 ? 'success' : 'warning',
            target: 80,
            caption: change(card, (delta) => `${delta} pts`),
        })),
        tile({
            key: 'required-or-hours',
            label: 'Required OR-Hours',
            definition: 'Projected operating-room hours for the forecast case volume.',
        }, reqHours, (card) => ({
            display: formatOrHours(card.value),
            status: 'info',
            trajectory: orHoursTrajectory,
            caption: change(card, formatOrHours),
        })),
    ];

    return (
        <DashboardLayout>
            <Head title="OR Resource Planning" />
            <PageContentLayout
                title="OR Resource Planning"
                subtitle="Projected OR demand from recorded case history"
                headerContent={null}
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
                                                    <stop offset="0%" stopColor={infoColor} stopOpacity={0.18} />
                                                    <stop offset="100%" stopColor={infoColor} stopOpacity={0.02} />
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
                                                tickFormatter={(value: number) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                                                width={56}
                                                label={{ value: 'OR-hours / mo', angle: -90, position: 'insideLeft', style: { fill: axisColor, fontSize: 12 } }}
                                            />
                                            <Tooltip
                                                contentStyle={{ backgroundColor: surfaceColor, borderColor: gridColor, color: axisColor, borderRadius: 8 }}
                                                labelStyle={{ color: axisColor }}
                                                formatter={((value: number, name: string) => [formatOrHours(value), name]) as never}
                                            />
                                            <Legend wrapperStyle={{ fontSize: 12, color: axisColor }} />
                                            {/* Confidence band: upper as filled area, lower masks it back to baseline */}
                                            <Area type="monotone" dataKey="upper" name="Upper bound" stroke="none" fill="url(#rpBand)" connectNulls />
                                            <Area type="monotone" dataKey="lower" name="Lower bound" stroke="none" fill={surfaceColor} fillOpacity={1} connectNulls />
                                            <Line type="monotone" dataKey="actual" name="Realized OR-hours" stroke={successColor} strokeWidth={3} dot={{ r: 3 }} connectNulls />
                                            <Line type="monotone" dataKey="forecast" name="Projected OR-hours" stroke={infoColor} strokeWidth={3} strokeDasharray="6 4" dot={{ r: 3 }} connectNulls />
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
                                    <table className="w-full text-left text-sm tabular-nums">
                                        <thead>
                                            <tr className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Month</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Required rooms</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Rooms with recorded cases</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Difference</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {requirements.map((row) => (
                                                <tr key={row.date} className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                    <th scope="row" className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark font-medium">{row.date}</th>
                                                    <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">{row.demand}</td>
                                                    <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">{row.capacity ?? 'Not recorded'}</td>
                                                    <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">{roomDifference(row.demand, row.capacity)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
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
                                                    formatter={((value: number, name: string) => [`${value}`, name]) as never}
                                                />
                                                <Legend wrapperStyle={{ fontSize: 12, color: axisColor }} />
                                                <Bar dataKey="staff" name="Required staff (estimate)" fill={infoColor} radius={[4, 4, 0, 0]} maxBarSize={36} />
                                                <Bar dataKey="rooms" name="Required rooms" fill={successColor} radius={[4, 4, 0, 0]} maxBarSize={36} />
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
