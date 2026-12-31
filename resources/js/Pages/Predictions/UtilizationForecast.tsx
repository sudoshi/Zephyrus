import { useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ComposedChart,
    Area,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ReferenceLine,
    ResponsiveContainer,
} from 'recharts';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { BarChart } from '@/Components/Dashboard/Charts/BarChart';
import { chartToken } from '@/Components/Dashboard/Charts/chartTokens';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import type { StatusLevel } from '@/Components/system';
import { useDarkMode } from '@/hooks/useDarkMode';

interface ForecastPoint {
    label: string;
    type: 'historical' | 'forecast';
    actual?: number | null;
    forecast?: number | null;
    lower?: number | null;
    upper?: number | null;
}

interface ForecastMetrics {
    predictedUtilization: number;
    predictedUtilizationTrend: number;
    predictionRange: number;
    projectedCaseVolume: number;
    projectedCaseTrend: number;
    bottleneckRisk: string;
    bottleneckRiskLevel: string;
    targetUtilization: number;
    timeframe: string;
}

interface Forecast {
    metrics: ForecastMetrics;
    series: ForecastPoint[];
    factors: Array<{ name: string; impact: number }>;
    hasData: boolean;
}

const STATUS_LEVELS: readonly StatusLevel[] = ['critical', 'warning', 'success', 'info', 'neutral'];

const isStatusLevel = (value: string): value is StatusLevel =>
    (STATUS_LEVELS as readonly string[]).includes(value);

interface ForecastTooltipProps {
    active?: boolean;
    payload?: Array<{ payload: ForecastPoint }>;
    label?: string;
}

// Recharts fills these props in when it clones the element.
const ForecastTooltip = ({ active, payload, label }: ForecastTooltipProps) => {
    if (!active || !payload || payload.length === 0) return null;
    const datum = payload[0].payload;
    return (
        <div
            className="p-3 rounded-lg border shadow-lg bg-healthcare-surface dark:bg-healthcare-surface-dark border-healthcare-border dark:border-healthcare-border-dark"
        >
            <p className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {label}
            </p>
            <div className="mt-1 space-y-0.5 text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                {datum.actual != null && <p>Actual: {datum.actual}%</p>}
                {datum.forecast != null && datum.actual == null && (
                    <>
                        <p>Forecast: {datum.forecast}%</p>
                        <p>
                            Range: {datum.lower}% – {datum.upper}%
                        </p>
                    </>
                )}
            </div>
        </div>
    );
};

// Utilization Forecast rebuilt on the gold-standard design system: the KPI wall is
// one MetricGrid of KpiTiles (status + target + forecast sparkline), the forecast
// charts live in Panels under Section headers, and the horizon toggle moves into
// the Section actions slot. Values are server-computed; empty states render rather
// than fabricating data.

const EMPTY_FORECAST: Forecast = {
    metrics: {
        predictedUtilization: 0,
        predictedUtilizationTrend: 0,
        predictionRange: 0,
        projectedCaseVolume: 0,
        projectedCaseTrend: 0,
        bottleneckRisk: 'Unknown',
        bottleneckRiskLevel: 'info',
        targetUtilization: 80,
        timeframe: 'month',
    },
    series: [],
    factors: [],
    hasData: false,
};

const UtilizationForecast = ({ forecast = EMPTY_FORECAST }: { forecast?: Forecast }) => {
    const { metrics, series, factors, hasData } = forecast;
    const [isDarkMode] = useDarkMode();
    const themeColors = {
        border: chartToken('border', isDarkMode),
        text: chartToken('text-secondary', isDarkMode),
        surface: chartToken('surface', isDarkMode),
        info: chartToken('info', isDarkMode),
        success: chartToken('success', isDarkMode),
        warning: chartToken('warning', isDarkMode),
    };
    const [selectedTimeframe, setSelectedTimeframe] = useState(metrics.timeframe || 'month');

    const onTimeframeChange = (event: ChangeEvent<HTMLSelectElement>) => {
        const value = event.target.value;
        setSelectedTimeframe(value);
        // A reload always keeps state and scroll position.
        router.reload({ data: { timeframe: value }, only: ['forecast'] });
    };

    const forecastPeriods = useMemo(() => series.filter((point) => point.type === 'forecast'), [series]);

    // Real predicted-utilization trajectory from the forecast series (actual where
    // present, otherwise forecast). Only emitted when ≥2 points exist.
    const utilizationTrajectory = useMemo(() => {
        const points = series
            .map((point) => point.actual ?? point.forecast)
            .filter((value): value is number => typeof value === 'number');
        return points.length >= 2 ? points : null;
    }, [series]);

    // Contributing-factor weights as a horizontal chart.js bar chart.
    const factorChart = useMemo(
        () => ({
            labels: factors.map((factor) => factor.name),
            datasets: [
                {
                    label: 'Relative impact',
                    data: factors.map((factor) => factor.impact),
                    backgroundColor: 'rgba(var(--color-healthcare-info), 0.55)',
                    borderColor: 'rgb(var(--color-healthcare-info))',
                    borderWidth: 1,
                    borderRadius: 4,
                },
            ],
        }),
        [factors],
    );

    const utilTrend = Number(metrics.predictedUtilizationTrend ?? 0);
    const caseTrend = Number(metrics.projectedCaseTrend ?? 0);
    const predictedUtil = Number(metrics.predictedUtilization ?? 0);
    const target = Number(metrics.targetUtilization ?? 80);
    const riskLevel: StatusLevel = isStatusLevel(metrics.bottleneckRiskLevel) ? metrics.bottleneckRiskLevel : 'info';

    const range = Number(metrics.predictionRange ?? 0);

    const kpiMetrics = [
        metric({
            key: 'predicted-utilization',
            label: 'Predicted Utilization',
            value: predictedUtil,
            unit: '%',
            status: predictedUtil >= 90 ? 'critical' : predictedUtil >= target ? 'success' : 'warning',
            target,
            trajectory: utilizationTrajectory,
            caption: `${utilTrend > 0 ? '+' : ''}${utilTrend} pts vs. the last recorded month`,
            definition: 'Projected operating-room utilization for the selected horizon.',
        }),
        // The range is the forecast's own uncertainty. A single "confidence"
        // score would need a rule nobody has agreed, so none is shown.
        metric({
            key: 'prediction-range',
            label: 'Prediction Range',
            value: range,
            display: `±${range} pts`,
            status: 'neutral',
            caption: `${Math.max(0, Math.round((predictedUtil - range) * 10) / 10)}% to ${Math.min(100, Math.round((predictedUtil + range) * 10) / 10)}% · 95% interval`,
            definition: 'The 95% interval around the predicted utilization, from how far past months fell from the trend line. A wider range means a less certain forecast.',
        }),
        metric({
            key: 'projected-case-volume',
            label: 'Projected Case Volume',
            value: Number(metrics.projectedCaseVolume ?? 0),
            status: 'info',
            caption: `${caseTrend > 0 ? '+' : ''}${caseTrend}% vs current/mo`,
            definition: 'Projected surgical case volume for the selected horizon.',
        }),
        metric({
            key: 'bottleneck-risk',
            label: 'Bottleneck Risk',
            value: 0,
            display: metrics.bottleneckRisk ?? 'Unknown',
            status: riskLevel,
            caption: 'From predicted utilization and its trend',
            definition: 'Forecasted risk of an OR throughput bottleneck over the horizon.',
        }),
    ];

    const horizonControls = (
        <select
            value={selectedTimeframe}
            onChange={onTimeframeChange}
            aria-label="Forecast horizon"
            className="rounded-md border border-healthcare-border-control bg-healthcare-well py-1.5 pl-3 pr-8 text-xs text-healthcare-text-primary shadow-inset dark:border-healthcare-border-control-dark dark:bg-healthcare-well-dark dark:text-healthcare-text-primary-dark"
        >
            <option value="month">Next Month</option>
            <option value="quarter">Next Quarter</option>
            <option value="year">Next Year</option>
        </select>
    );

    return (
        <DashboardLayout>
            <Head title="Utilization Forecast - ZephyrusOR" />
            <PageContentLayout
                title="Utilization Forecast"
                subtitle="Predict future OR utilization patterns and trends"
                headerContent={null}
            >
                <div className="flex flex-col gap-5">
                    <Section
                        title="Forecast outlook"
                        icon="heroicons:chart-bar"
                        summary="Projected utilization, its range, volume and bottleneck risk"
                        actions={horizonControls}
                    >
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <Section
                        title="Utilization forecast"
                        icon="heroicons:presentation-chart-line"
                        summary="Historical actuals with projected utilization and confidence band"
                    >
                        <Panel className="p-4">
                            {hasData && series.length > 0 ? (
                                <div className="h-[350px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart
                                            data={series}
                                            margin={{ top: 20, right: 32, left: 8, bottom: 24 }}
                                        >
                                            <defs>
                                                <linearGradient id="forecastBand" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor={themeColors.info} stopOpacity={0.22} />
                                                    <stop offset="100%" stopColor={themeColors.info} stopOpacity={0.04} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={themeColors.border}
                                                strokeOpacity={isDarkMode ? 0.25 : 1}
                                            />
                                            <XAxis
                                                dataKey="label"
                                                tick={{ fill: themeColors.text, fontSize: 12 }}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                domain={['dataMin - 8', 'dataMax + 8']}
                                                tick={{ fill: themeColors.text, fontSize: 12 }}
                                                tickLine={false}
                                                width={44}
                                                tickFormatter={(value: number) => `${value}%`}
                                            />
                                            <Tooltip content={<ForecastTooltip />} />
                                            <Legend wrapperStyle={{ fontSize: '12px', color: themeColors.text }} />
                                            <ReferenceLine
                                                y={metrics.targetUtilization}
                                                stroke={themeColors.warning}
                                                strokeDasharray="4 4"
                                                label={{
                                                    value: `Target ${metrics.targetUtilization}%`,
                                                    position: 'right',
                                                    fill: themeColors.warning,
                                                    fontSize: 12,
                                                }}
                                            />
                                            {/* Confidence band: upper bound area down to lower bound */}
                                            <Area
                                                type="monotone"
                                                dataKey="upper"
                                                name="Confidence range"
                                                stroke="none"
                                                fill="url(#forecastBand)"
                                                connectNulls
                                                isAnimationActive={false}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="lower"
                                                stroke="none"
                                                fill={themeColors.surface}
                                                fillOpacity={1}
                                                connectNulls
                                                legendType="none"
                                                isAnimationActive={false}
                                            />
                                            {/* Historical actuals: solid line */}
                                            <Line
                                                type="monotone"
                                                dataKey="actual"
                                                name="Actual"
                                                stroke={themeColors.info}
                                                strokeWidth={2.5}
                                                dot={{ r: 3 }}
                                                activeDot={{ r: 5 }}
                                                connectNulls={false}
                                                isAnimationActive={false}
                                            />
                                            {/* Forecast: dashed line */}
                                            <Line
                                                type="monotone"
                                                dataKey="forecast"
                                                name="Forecast"
                                                stroke={themeColors.success}
                                                strokeWidth={2.5}
                                                strokeDasharray="5 4"
                                                dot={{ r: 3 }}
                                                activeDot={{ r: 5 }}
                                                connectNulls
                                                isAnimationActive={false}
                                            />
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <EmptyState message="No utilization history available to forecast." icon="heroicons:chart-bar" />
                            )}
                        </Panel>
                    </Section>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Section
                            title="Prediction intervals"
                            icon="heroicons:chart-bar-square"
                            summary="Projected utilization and its range, by forecast period"
                        >
                            <Panel className="p-4">
                                {forecastPeriods.length > 0 ? (
                                    <table className="w-full text-left text-sm tabular-nums">
                                        <thead>
                                            <tr className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Period</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Forecast</th>
                                                <th scope="col" className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">95% interval</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {forecastPeriods.map((point) => (
                                                <tr key={point.label} className="border-b border-healthcare-border last:border-b-0 dark:border-healthcare-border-dark">
                                                    <th scope="row" className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark font-medium">{point.label}</th>
                                                    <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">{point.forecast != null ? `${point.forecast}%` : 'Not recorded'}</td>
                                                    <td className="px-3 py-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark text-right">
                                                        {point.lower != null && point.upper != null ? `${point.lower}% to ${point.upper}%` : 'Not recorded'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <EmptyState message="No forecast periods to display." icon="heroicons:chart-bar-square" />
                                )}
                            </Panel>
                        </Section>

                        <Section
                            title="Contributing factors"
                            icon="heroicons:scale"
                            summary="Relative impact of demand drivers"
                        >
                            <Panel className="p-4">
                                {factors.length > 0 ? (
                                    <div className="h-[350px]">
                                        <BarChart
                                            data={factorChart}
                                            options={{
                                                indexAxis: 'y',
                                                plugins: { legend: { display: false } },
                                            }}
                                        />
                                    </div>
                                ) : (
                                    <EmptyState message="No contributing-factor data available." icon="heroicons:scale" />
                                )}
                            </Panel>
                        </Section>
                    </div>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default UtilizationForecast;
