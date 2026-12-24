import React from 'react';
import { Head } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Section, MetricGrid, Panel, EmptyState, metric, STATUS_VAR } from '@/Components/system';

// Nothing records block releases or requests for block time, so the band tiles
// count utilization and say so.

const CELL_TIER_STYLES = {
    success: 'border-healthcare-success/40 dark:border-healthcare-success-dark/40 bg-healthcare-success/5 dark:bg-healthcare-success-dark/10',
    info: 'border-healthcare-info/40 dark:border-healthcare-info-dark/40 bg-healthcare-info/5 dark:bg-healthcare-info-dark/10',
    warning: 'border-healthcare-warning/40 dark:border-healthcare-warning-dark/40 bg-healthcare-warning/5 dark:bg-healthcare-warning-dark/10',
};

// statusTier on a calendar cell maps to the four-color status vocabulary so the
// utilization figure is coloured via STATUS_VAR (paired with the visible label).
const TIER_STATUS = { success: 'success', info: 'info', warning: 'warning' };

const UNKNOWN = { value: 0, display: '—', status: 'neutral' };

const BlockSchedule = ({ metrics, calendar }) => {
    const hasCalendar = calendar.rows.length > 0 && calendar.days.length > 0;
    const { totalBlocks, recordedBlocks, utilization, utilizationChange, below70, atLeast90 } = metrics;

    const bandTile = (key, label, count, status) => metric({
        key, label,
        ...(count === null
            ? { ...UNKNOWN, caption: 'No utilization recorded' }
            : { value: count, status, caption: `of ${recordedBlocks} blocks with recorded utilization` }),
        definition: 'Blocks counted by recorded utilization. This is not a count of released or requested blocks.',
    });

    const kpiMetrics = [
        metric({
            key: 'total-blocks', label: 'Total blocks', value: totalBlocks,
            caption: `${recordedBlocks} with recorded utilization`,
            definition: 'OR block-time allocations on the calendar below.',
        }),
        metric({
            key: 'utilization', label: 'Utilization',
            ...(utilization === null
                ? { ...UNKNOWN, caption: 'No utilization recorded' }
                : {
                    value: utilization, unit: '%',
                    status: utilizationChange > 0 ? 'success' : utilizationChange < 0 ? 'warning' : 'neutral',
                    caption: utilizationChange === null
                        ? 'No earlier dates to compare'
                        : `${utilizationChange > 0 ? '+' : ''}${utilizationChange} pts vs. the earlier half of the range`,
                }),
            definition: 'Average recorded utilization of the blocks that have one.',
        }),
        bandTile('below-70', 'Below 70% used', below70, below70 > 0 ? 'warning' : 'neutral'),
        bandTile('at-least-90', '90% or more used', atLeast90, 'neutral'),
    ];

    return (
        <DashboardLayout>
            <Head title="Block Schedule - ZephyrusOR" />
            <PageContentLayout
                title="Block Schedule"
                subtitle="OR block time allocations"
            >
                <div className="flex flex-col gap-5">
                    <Section
                        title="Block time"
                        icon="heroicons:squares-2x2"
                        summary="Allocation and utilization for all recorded blocks"
                    >
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <Section
                        title="Block calendar"
                        icon="heroicons:calendar-days"
                        summary={calendar.rangeLabel || undefined}
                    >
                        <Panel className="p-4">
                            {hasCalendar ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse">
                                        <thead>
                                            <tr>
                                                <th className="sticky left-0 z-10 bg-healthcare-surface dark:bg-healthcare-surface-dark p-2 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark border-b border-healthcare-border dark:border-healthcare-border-dark">
                                                    Room
                                                </th>
                                                {calendar.days.map((day) => (
                                                    <th
                                                        key={day.date}
                                                        className="p-2 text-center text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark border-b border-healthcare-border dark:border-healthcare-border-dark"
                                                    >
                                                        <div className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                            {day.weekday}
                                                        </div>
                                                        <div>{day.label}</div>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {calendar.rows.map((row) => (
                                                <tr key={row.room}>
                                                    <td className="sticky left-0 z-10 bg-healthcare-surface dark:bg-healthcare-surface-dark p-2 text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark border-b border-healthcare-border dark:border-healthcare-border-dark whitespace-nowrap">
                                                        {row.room}
                                                    </td>
                                                    {row.cells.map((cell) => (
                                                        <td
                                                            key={`${row.room}-${cell.date}`}
                                                            className="p-1 align-top border-b border-healthcare-border dark:border-healthcare-border-dark"
                                                        >
                                                            {cell.hasBlock ? (
                                                                <div className={`rounded-md border p-2 ${CELL_TIER_STYLES[cell.statusTier] ?? 'border-healthcare-border dark:border-healthcare-border-dark'}`}>
                                                                    <div className="text-xs font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                                        {cell.service}
                                                                    </div>
                                                                    {cell.surgeon && (
                                                                        <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                                            {cell.surgeon}
                                                                        </div>
                                                                    )}
                                                                    {cell.timeRange && (
                                                                        <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark tabular-nums">
                                                                            {cell.timeRange}
                                                                        </div>
                                                                    )}
                                                                    {cell.utilization === null && (
                                                                        <div className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                                            Utilization not recorded
                                                                        </div>
                                                                    )}
                                                                    {cell.utilization !== null && (
                                                                        <div
                                                                            className="mt-1 flex items-center justify-between text-xs font-semibold"
                                                                            style={{ color: STATUS_VAR[TIER_STATUS[cell.statusTier]] ?? undefined }}
                                                                        >
                                                                            <span className="tabular-nums">{cell.utilization}%</span>
                                                                            {cell.statusLabel && <span>{cell.statusLabel}</span>}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div className="h-full min-h-[3rem] rounded-md border border-dashed border-healthcare-border dark:border-healthcare-border-dark" />
                                                            )}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <EmptyState
                                    message="No block allocations recorded"
                                    icon="heroicons:calendar-days"
                                />
                            )}
                        </Panel>
                    </Section>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default BlockSchedule;
