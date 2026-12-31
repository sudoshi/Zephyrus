import { useMemo } from 'react';
import { Head } from '@inertiajs/react';
import {
    ComposedChart,
    Area,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from 'recharts';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { BarChart } from '@/Components/Dashboard/Charts/BarChart';
import { chartToken } from '@/Components/Dashboard/Charts/chartTokens';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';

interface DemandMetrics {
    projectedVolume?: number | null;
    currentVolume?: number | null;
    projectedDeltaPct?: number | null;
    growthRatePct?: number | null;
    seasonalityScore?: number | null;
    seasonalityLabel?: string | null;
    peakMonth?: string | null;
    modelAccuracyPct?: number | null;
}

interface DemandPoint {
    label: string;
    actual?: number | null;
    forecast?: number | null;
    lower?: number | null;
    upper?: number | null;
}

interface ServiceDemand {
    service: string;
    current: number;
    projected: number;
}

interface DemandAnalysisProps {
    metrics?: DemandMetrics;
    series?: DemandPoint[];
    byService?: ServiceDemand[];
    hasData?: boolean;
    projectionMethod?: string | null;
}

const SERIES_LABELS: Record<string, string> = {
    actual: 'Actual',
    forecast: 'Forecast',
    upper: 'Upper bound',
    lower: 'Lower bound',
};

const formatPercent = (value: number | null | undefined): string =>
    typeof value === 'number' ? `${value > 0 ? '+' : ''}${value.toFixed(1)}%` : 'Not recorded';

const tooltipFormatter = (value: number | null | undefined, name: string): [string | null, string | null] =>
    value == null ? [null, null] : [`${value} cases`, SERIES_LABELS[name] ?? name];
import { useDarkMode } from '@/hooks/useDarkMode';

// Demand Analysis rebuilt on the gold-standard design system: the KPI wall is one
// MetricGrid of KpiTiles (status + target + forecast sparkline), the forecast
// charts live in Panels under Section headers. Values are server-computed; the
// page renders empty states rather than fabricating data.

const DemandAnalysis = ({
    metrics = {},
    series = [],
    byService = [],
    hasData = false,
    projectionMethod = '',
}: DemandAnalysisProps) => {
    const [isDarkMode] = useDarkMode();

    // The lower-band area is filled with the panel surface so it cuts the
    // bottom out of the upper band, leaving a shaded confidence interval.
    const panelFill = chartToken('surface', isDarkMode);
    const axisColor = chartToken('text-secondary', isDarkMode);
    const gridColor = chartToken('border', isDarkMode);
    const infoColor = chartToken('info', isDarkMode);
    const successColor = chartToken('success', isDarkMode);

    const recordedMonths = useMemo(
        () => series.filter((point): point is DemandPoint & { actual: number } => typeof point.actual === 'number'),
        [series],
    );
    const peakVolume = recordedMonths.reduce((peak, point) => Math.max(peak, point.actual), 0);

    // Growth-analysis: current vs projected monthly demand per service.
    const growthData = useMemo(
        () => ({
            labels: byService.map((row) => row.service),
            datasets: [
                {
                    label: 'Current',
                    data: byService.map((row) => row.current),
                    backgroundColor: 'rgb(var(--color-healthcare-info))',
                    borderRadius: 4,
                    barPercentage: 0.6,
                },
                {
                    label: 'Projected',
                    data: byService.map((row) => row.projected),
                    backgroundColor: 'rgb(var(--color-healthcare-success))',
                    borderRadius: 4,
                    barPercentage: 0.6,
                },
            ],
        }),
        [byService]
    );

    // Real predicted volume trajectory: the monthly forecast series (actuals where
    // present, otherwise the projected value). Only emitted when ≥2 points exist —
    // never fabricated.
    const volumeTrajectory = useMemo(() => {
        const points = series
            .map((point) => point.forecast ?? point.actual)
            .filter((value): value is number => typeof value === 'number');
        return points.length >= 2 ? points : null;
    }, [series]);

    const growth = Number(metrics.growthRatePct ?? 0);
    const accuracy = Number(metrics.modelAccuracyPct ?? 0);
    const seasonalityScore = Number(metrics.seasonalityScore ?? 0);

    const kpiMetrics = [
        metric({
            key: 'predicted-volume',
            label: 'Predicted Volume',
            value: Number(metrics.projectedVolume ?? 0),
            status: 'info',
            target: metrics.currentVolume != null ? Number(metrics.currentVolume) : null,
            targetDisplay: metrics.currentVolume != null ? `${Number(metrics.currentVolume).toLocaleString()} current` : null,
            trajectory: volumeTrajectory,
            caption: `${formatPercent(metrics.projectedDeltaPct)} vs current volume`,
            definition: 'Projected surgical case volume for the forecast horizon.',
        }),
        metric({
            key: 'growth-rate',
            label: 'Growth Rate',
            value: growth,
            display: formatPercent(growth),
            status: growth >= 0 ? 'success' : 'warning',
            caption: 'vs trailing average',
            definition: 'Month-over-month demand growth rate against the trailing average.',
        }),
        metric({
            key: 'seasonality',
            label: 'Seasonality',
            value: seasonalityScore,
            display: metrics.seasonalityLabel ?? '—',
            status: seasonalityScore >= 5 ? 'warning' : 'info',
            target: 10,
            targetDisplay: `${seasonalityScore}/10 impact`,
            caption: metrics.peakMonth ? `Peak ${metrics.peakMonth}` : 'Seasonal impact score',
            definition: 'Strength of seasonal demand variation (0–10) and its peak month.',
        }),
        metric({
            key: 'model-accuracy',
            label: 'Model Accuracy',
            value: accuracy,
            unit: '%',
            status: accuracy >= 85 ? 'success' : accuracy >= 70 ? 'warning' : 'critical',
            caption: 'In-sample fit',
            definition: 'In-sample fit of the demand projection model.',
        }),
    ];

    return (
        <DashboardLayout>
            <Head title="Demand Analysis - ZephyrusOR" />
            <PageContentLayout
                title="Demand Analysis"
                subtitle="Analyze and predict surgical service demand patterns"
                headerContent={null}
            >
                <div className="flex flex-col gap-5">
                    <Section
                        title="Demand outlook"
                        icon="heroicons:chart-bar"
                        summary={metrics.seasonalityLabel ? `Seasonality: ${metrics.seasonalityLabel}` : 'Projected volume, growth & model fit'}
                    >
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <Section
                        title="Volume forecast"
                        icon="heroicons:presentation-chart-line"
                        summary="Historical actuals with projected demand and 95% confidence band"
                        actions={projectionMethod ? (
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{projectionMethod}</span>
                        ) : undefined}
                    >
                        <Panel className="p-4">
                            {hasData && series.length > 0 ? (
                                <div
                                    className="h-[350px]"
                                    role="img"
                                    aria-label="Monthly surgical case volume: historical actuals with projected demand and 95% confidence band"
                                >
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart
                                            data={series}
                                            margin={{ top: 16, right: 24, left: 8, bottom: 8 }}
                                        >
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={gridColor}
                                                strokeOpacity={isDarkMode ? 0.3 : 1}
                                            />
                                            <XAxis
                                                dataKey="label"
                                                tick={{ fill: axisColor, fontSize: 12 }}
                                                tickSize={8}
                                            />
                                            <YAxis
                                                tick={{ fill: axisColor, fontSize: 12 }}
                                                width={48}
                                                label={{
                                                    value: 'Cases',
                                                    angle: -90,
                                                    position: 'insideLeft',
                                                    style: { fill: axisColor, fontSize: 12 },
                                                }}
                                            />
                                            <Tooltip
                                                formatter={tooltipFormatter as never}
                                                contentStyle={{
                                                    backgroundColor: panelFill,
                                                    border: `1px solid ${gridColor}`,
                                                    borderRadius: 8,
                                                    color: axisColor,
                                                }}
                                            />
                                            <Legend wrapperStyle={{ fontSize: 12, color: axisColor }} />
                                            {/* Confidence band: upper area shaded, lower area cut out with the surface fill */}
                                            <Area
                                                type="monotone"
                                                dataKey="upper"
                                                name="Upper bound"
                                                stroke="none"
                                                fill={infoColor}
                                                fillOpacity={0.16}
                                                connectNulls
                                                legendType="none"
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="lower"
                                                name="Lower bound"
                                                stroke="none"
                                                fill={panelFill}
                                                fillOpacity={1}
                                                connectNulls
                                                legendType="none"
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="actual"
                                                name="Actual"
                                                stroke={infoColor}
                                                strokeWidth={2.5}
                                                dot={{ r: 3 }}
                                                connectNulls
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey="forecast"
                                                name="Forecast"
                                                stroke={successColor}
                                                strokeWidth={2.5}
                                                strokeDasharray="5 4"
                                                dot={{ r: 3 }}
                                                connectNulls
                                            />
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <EmptyState message="No case history available to forecast demand" icon="heroicons:chart-bar" />
                            )}
                        </Panel>
                    </Section>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Section
                            title="Seasonal patterns"
                            icon="heroicons:calendar"
                            summary="Recorded cases by month, against the busiest month"
                        >
                            <Panel className="p-4">
                                {hasData && recordedMonths.length > 0 ? (
                                    <table className="w-full text-left text-sm tabular-nums">
                                        <thead>
                                            <tr className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Month</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Cases</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Share of peak month</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {recordedMonths.map((point) => {
                                                const share = peakVolume > 0 ? Math.round((point.actual / peakVolume) * 100) : 0;
                                                return (
                                                    <tr key={point.label} className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                        <th scope="row" className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark font-medium">{point.label}</th>
                                                        <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">{point.actual.toLocaleString()}</td>
                                                        <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                            <div className="flex items-center gap-2">
                                                                <div className="h-2 flex-1 rounded-full border border-healthcare-border bg-healthcare-well shadow-inset dark:border-healthcare-border-dark dark:bg-healthcare-well-dark">
                                                                    <div className="h-full rounded-full bg-healthcare-info dark:bg-healthcare-info-dark" style={{ width: `${share}%` }} />
                                                                </div>
                                                                <span className="w-10 text-right text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{share}%</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                ) : (
                                    <EmptyState message="No monthly history to chart" icon="heroicons:calendar" />
                                )}
                            </Panel>
                        </Section>

                        <Section
                            title="Growth by service"
                            icon="heroicons:arrow-trending-up"
                            summary="Current vs projected monthly demand per service"
                        >
                            <Panel className="p-4">
                                {hasData && byService.length > 0 ? (
                                    <div className="h-[350px] w-full">
                                        <BarChart
                                            data={growthData}
                                            options={{
                                                plugins: { legend: { display: true, position: 'top' } },
                                            }}
                                        />
                                    </div>
                                ) : (
                                    <EmptyState message="No service-level demand to compare" icon="heroicons:arrow-trending-up" />
                                )}
                            </Panel>
                        </Section>
                    </div>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default DemandAnalysis;
