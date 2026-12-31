import { Head } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Section, MetricGrid, Panel, EmptyState, metric, STATUS_VAR } from '@/Components/system';
import type { StatusLevel } from '@/Components/system';

// Nothing records block releases or requests for block time, so the band tiles
// count utilization and say so.

type Tier = 'success' | 'info' | 'warning';

export interface BlockCell {
    date: string;
    hasBlock: boolean;
    service: string | null;
    surgeon: string | null;
    timeRange: string | null;
    utilization: number | null;
    casesScheduled: number | null;
    casesPerformed: number | null;
    statusTier: Tier | null;
    statusLabel: string | null;
    upcoming?: boolean;
}

interface CalendarDay { date: string; label: string; weekday: string }
interface CalendarRow { room: string; cells: BlockCell[] }

interface BlockSchedulePayload {
    metrics: {
        totalBlocks: number;
        recordedBlocks: number;
        utilization: number | null;
        utilizationChange: number | null;
        below70: number | null;
        atLeast90: number | null;
    };
    calendar: { rangeLabel: string; days: CalendarDay[]; rows: CalendarRow[] };
}

const LOW_BAND = 70;
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const STRONG = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const BORDER = 'border-healthcare-border dark:border-healthcare-border-dark';
const CELL_TIER: Record<Tier, string> = {
    success: 'border-healthcare-success/40 dark:border-healthcare-success-dark/40 bg-healthcare-success/5 dark:bg-healthcare-success-dark/10',
    info: 'border-healthcare-info/40 dark:border-healthcare-info-dark/40 bg-healthcare-info/5 dark:bg-healthcare-info-dark/10',
    warning: 'border-healthcare-warning/40 dark:border-healthcare-warning-dark/40 bg-healthcare-warning/5 dark:bg-healthcare-warning-dark/10',
};
const UNKNOWN = { value: 0, display: '—', status: 'neutral' as StatusLevel };

/** Who holds a block: the fields a reader needs once per room, not once per day. */
const holderOf = (cell: BlockCell) => [cell.service, cell.surgeon, cell.timeRange].filter(Boolean).join(' · ');

/** The single holder of a room's blocks, or null when the room changes hands. */
function rowHolder(row: CalendarRow): string | null {
    const holders = new Set(row.cells.filter((cell) => cell.hasBlock).map(holderOf));
    return holders.size === 1 ? [...holders][0] : null;
}

interface LowHolder { key: string; room: string; holder: string; low: BlockCell[]; recorded: number }

/** Block holders with recorded days below the low band, most days first. */
function lowHolders(rows: CalendarRow[]): LowHolder[] {
    const found = new Map<string, LowHolder>();
    for (const row of rows) {
        for (const cell of row.cells) {
            if (!cell.hasBlock || cell.utilization === null) continue;
            const holder = holderOf(cell);
            const key = `${row.room}|${holder}`;
            const entry = found.get(key) ?? { key, room: row.room, holder, low: [], recorded: 0 };
            found.set(key, {
                ...entry,
                recorded: entry.recorded + 1,
                low: cell.utilization < LOW_BAND ? [...entry.low, cell] : entry.low,
            });
        }
    }
    return [...found.values()]
        .filter((entry) => entry.low.length > 0)
        .sort((a, b) => b.low.length - a.low.length || a.room.localeCompare(b.room));
}

function Cell({ cell, showHolder, dayLabel }: { cell: BlockCell; showHolder: boolean; dayLabel: string }) {
    if (!cell.hasBlock) {
        return <div className={`h-full min-h-[2.5rem] rounded-md border border-dashed ${BORDER}`} aria-label={`No block on ${dayLabel}`} />;
    }
    const tier = cell.statusTier;
    return (
        <div className={`rounded-md border px-2 py-1.5 ${tier ? CELL_TIER[tier] : BORDER}`}>
            {showHolder ? <div className={`text-xs ${MUTED}`}>{holderOf(cell)}</div> : null}
            {cell.utilization === null ? (
                <div className={`text-xs ${MUTED}`}>{cell.upcoming ? 'Upcoming' : 'Not recorded'}</div>
            ) : (
                <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: tier ? STATUS_VAR[tier] : undefined }}>
                    <span className="tabular-nums">{cell.utilization}%</span>
                    {cell.statusLabel ? <span>{cell.statusLabel}</span> : null}
                </div>
            )}
        </div>
    );
}

export default function BlockSchedule({ metrics, calendar }: BlockSchedulePayload) {
    const hasCalendar = calendar.rows.length > 0 && calendar.days.length > 0;
    const { totalBlocks, recordedBlocks, utilization, utilizationChange, below70, atLeast90 } = metrics;
    const dayLabel = new Map(calendar.days.map((day) => [day.date, `${day.weekday} ${day.label}`]));
    const low = lowHolders(calendar.rows);

    const bandTile = (key: string, label: string, count: number | null, status: StatusLevel) => metric({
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
                    status: (utilizationChange ?? 0) > 0 ? 'success' : (utilizationChange ?? 0) < 0 ? 'warning' : 'neutral',
                    caption: utilizationChange === null
                        ? 'No earlier dates to compare'
                        : `${utilizationChange > 0 ? '+' : ''}${utilizationChange} pts vs. the earlier half of the range`,
                }),
            definition: 'Average recorded utilization of the blocks that have one.',
        }),
        bandTile('below-70', 'Below 70% used', below70, (below70 ?? 0) > 0 ? 'warning' : 'neutral'),
        bandTile('at-least-90', '90% or more used', atLeast90, 'neutral'),
    ];

    return (
        <DashboardLayout>
            <Head title="Block Schedule" />
            <PageContentLayout title="Block Schedule" subtitle="OR block time allocations" headerContent={null}>
                <div className="flex flex-col gap-5">
                    <Section title="Block time" icon="heroicons:squares-2x2" summary="Allocation and utilization for all recorded blocks">
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    {low.length > 0 ? (
                        <Section
                            title="Blocks to review"
                            icon="heroicons:exclamation-triangle"
                            summary={`${low.length} block ${low.length === 1 ? 'holder has' : 'holders have'} days below ${LOW_BAND}% used`}
                        >
                            <Panel className="p-4">
                                <ul className={`divide-y ${BORDER.replace(/border-/g, 'divide-')}`}>
                                    {low.map((entry) => {
                                        const worst = entry.low.reduce((a, b) => ((b.utilization ?? 0) < (a.utilization ?? 0) ? b : a));
                                        return (
                                            <li key={entry.key} className="grid grid-cols-1 gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)_minmax(0,2.4fr)]">
                                                <span className={`text-sm font-semibold ${STRONG}`}>{entry.room}</span>
                                                <span className={`text-sm ${STRONG}`}>{entry.holder}</span>
                                                <span className={`text-sm tabular-nums ${MUTED}`}>
                                                    {entry.low.length} of {entry.recorded} recorded {entry.recorded === 1 ? 'day' : 'days'} below {LOW_BAND}% · lowest {worst.utilization}% on {dayLabel.get(worst.date) ?? worst.date}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <p className={`mt-3 text-xs ${MUTED}`}>
                                    The block holder is the service and surgeon the block is allocated to. No release or reallocation is recorded here.
                                </p>
                            </Panel>
                        </Section>
                    ) : null}

                    <Section title="Block calendar" icon="heroicons:calendar-days" summary={calendar.rangeLabel || undefined}>
                        <Panel className="p-4">
                            {hasCalendar ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse">
                                        <thead>
                                            <tr>
                                                <th scope="col" className={`sticky left-0 z-10 bg-healthcare-surface dark:bg-healthcare-surface-dark p-2 text-left text-xs font-medium border-b ${BORDER} ${MUTED}`}>
                                                    Room and block holder
                                                </th>
                                                {calendar.days.map((day) => (
                                                    <th key={day.date} scope="col" className={`p-2 text-center text-xs font-medium border-b ${BORDER} ${MUTED}`}>
                                                        <div className={`font-semibold ${STRONG}`}>{day.weekday}</div>
                                                        <div>{day.label}</div>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {calendar.rows.map((row) => {
                                                const holder = rowHolder(row);
                                                return (
                                                    <tr key={row.room}>
                                                        <th scope="row" className={`sticky left-0 z-10 bg-healthcare-surface dark:bg-healthcare-surface-dark p-2 text-left align-top border-b ${BORDER}`}>
                                                            <div className={`text-sm font-medium ${STRONG}`}>{row.room}</div>
                                                            {holder ? <div className={`text-xs font-normal ${MUTED}`}>{holder}</div> : null}
                                                        </th>
                                                        {row.cells.map((cell) => (
                                                            <td key={`${row.room}-${cell.date}`} className={`p-1 align-top border-b ${BORDER}`}>
                                                                <Cell cell={cell} showHolder={holder === null} dayLabel={dayLabel.get(cell.date) ?? cell.date} />
                                                            </td>
                                                        ))}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <EmptyState message="No block allocations recorded" icon="heroicons:calendar-days" />
                            )}
                        </Panel>
                    </Section>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
}
