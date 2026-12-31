import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { StudyLink } from '@/Components/Common/StudyLink';
import { Section, MetricGrid, Panel, metric } from '@/Components/system';
import { SourceFreshnessBanner } from '@/Components/Operations/OperationalDataState';
import { formatOperatingDay } from '@/features/operations/operatingDay';
import type { SourceFreshness } from '@/features/operations/sourceFreshness';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';
import { formatCoarseDurationSeconds } from '@/lib/duration';

type RoomState = 'in_progress' | 'delayed' | 'turnover' | 'available';

interface CurrentCase {
    patient: string;
    procedure: string;
    provider: string;
    startTime: string | null;
    expectedEndTime: string | null;
    expectedDuration: number;
    elapsed: number;
}

interface NextCase {
    startTime: string | null;
    procedure: string;
}

export interface Room {
    number: number;
    suiteName?: string;
    status: RoomState;
    currentCase?: CurrentCase | null;
    nextCase?: NextCase | null;
    timeRemaining?: number | null;
    turnoverTime?: number | null;
    delayMin?: number | null;
}

interface RoomStatusPayload {
    rooms?: Room[];
    operatingDay?: string | null;
    source?: SourceFreshness;
}

const SNAPSHOT = ['roomStatus'];
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const STRONG = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const CRITICAL = 'text-healthcare-critical dark:text-healthcare-critical-dark';
const ROW = 'grid grid-cols-1 gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.6fr)]';

const minutes = (value: number | null | undefined) => ((value ?? 0) < 1 ? '0 min' : formatCoarseDurationSeconds((value ?? 0) * 60));
const roomName = (room: Room) => room.suiteName ?? `Room ${room.number}`;
const nextText = (next: NextCase | null | undefined) => (next ? `Next ${next.startTime ?? 'time not recorded'} · ${next.procedure}` : 'No later case today');

function RunningRoom({ room }: { room: Room }) {
    const current = room.currentCase;
    if (!current) return null;
    const late = room.status === 'delayed';
    const share = current.expectedDuration > 0 ? Math.min(100, Math.round((current.elapsed / current.expectedDuration) * 100)) : 0;

    return (
        <li className={ROW}>
            <div className="min-w-0">
                <h3 className={`text-sm font-semibold ${STRONG}`}>{roomName(room)}</h3>
                <p className={`flex items-center gap-1 text-xs ${late ? `font-semibold ${CRITICAL}` : MUTED}`}>
                    <Icon icon={late ? 'heroicons:exclamation-triangle' : 'heroicons:play-circle'} className="size-4" aria-hidden="true" />
                    {late ? `Running ${minutes(room.delayMin)} over` : 'In progress'}
                </p>
            </div>
            <div className="min-w-0">
                <p className={`text-sm ${STRONG}`}>{current.procedure}</p>
                <p className={`text-xs ${MUTED}`}>{current.provider} · {current.patient}</p>
            </div>
            <div className="min-w-0">
                <div
                    role="progressbar"
                    aria-label={`${roomName(room)} case progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={share}
                    className="h-2 overflow-hidden rounded-full border border-healthcare-border bg-healthcare-well shadow-inset dark:border-healthcare-border-dark dark:bg-healthcare-well-dark"
                >
                    <div
                        className={`h-full ${late ? 'bg-healthcare-critical dark:bg-healthcare-critical-dark' : 'bg-healthcare-primary dark:bg-healthcare-primary-dark'}`}
                        style={{ width: `${share}%` }}
                    />
                </div>
                <p className={`mt-1 text-xs tabular-nums ${MUTED}`}>
                    {minutes(current.elapsed)} of {minutes(current.expectedDuration)} scheduled
                    {late ? '' : ` · ${minutes(room.timeRemaining)} left`}
                    {current.expectedEndTime ? ` · scheduled end ${current.expectedEndTime}` : ''}
                </p>
            </div>
            <p className={`min-w-0 text-xs ${MUTED}`}>{nextText(room.nextCase)}</p>
        </li>
    );
}

function OpenRoom({ room }: { room: Room }) {
    const turnover = room.status === 'turnover';

    return (
        <li className="grid grid-cols-1 gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,4fr)]">
            <h3 className={`text-sm font-semibold ${STRONG}`}>{roomName(room)}</h3>
            <p className={`flex items-center gap-1 text-xs ${MUTED}`}>
                <Icon icon={turnover ? 'heroicons:arrow-path' : 'heroicons:check-circle'} className="size-4" aria-hidden="true" />
                {turnover ? `Turnover · next case in ${minutes(room.turnoverTime)}` : 'Open'}
            </p>
            <p className={`min-w-0 text-xs ${MUTED}`}>{nextText(room.nextCase)}</p>
        </li>
    );
}

export default function RoomStatus({ roomStatus = null }: { roomStatus?: RoomStatusPayload | null }) {
    const [status, setStatus] = useState<'all' | RoomState>('all');
    const { refreshing, failed, refresh } = useSnapshotRefresh(SNAPSHOT);
    const hasSnapshot = Array.isArray(roomStatus?.rooms);
    const rooms = roomStatus?.rooms ?? [];
    const visible = status === 'all' ? rooms : rooms.filter((room) => room.status === status);

    const late = visible.filter((room) => room.status === 'delayed');
    const running = visible.filter((room) => room.status === 'in_progress');
    const waiting = visible.filter((room) => (room.status === 'turnover' || room.status === 'available') && room.nextCase);
    const idle = visible.filter((room) => room.status === 'available' && !room.nextCase);

    const inUse = rooms.filter((room) => room.status === 'in_progress' || room.status === 'delayed').length;
    const available = rooms.filter((room) => room.status === 'available').length;
    const turnover = rooms.filter((room) => room.status === 'turnover').length;
    const lateCount = rooms.filter((room) => room.status === 'delayed').length;
    const pct = (count: number) => (rooms.length > 0 ? Math.round((count / rooms.length) * 100) : 0);

    const roomMetrics = [
        metric({
            key: 'in-use', label: 'In use', value: inUse, display: `${inUse} of ${rooms.length}`,
            status: 'info', caption: `${pct(inUse)}% of rooms`,
            definition: 'Rooms with a patient in the room at the simulated time, from the recorded in-room and out-of-room times.',
        }),
        metric({
            key: 'late', label: 'Running over', value: lateCount, display: String(lateCount),
            status: lateCount > 0 ? 'critical' : 'neutral',
            definition: 'Rooms whose case has run more than 15% past its scheduled duration.',
        }),
        metric({
            key: 'turnovers', label: 'In turnover', value: turnover, display: String(turnover),
            status: turnover > 0 ? 'warning' : 'neutral',
            definition: 'Rooms between cases with the next case due within 45 minutes.',
        }),
        metric({
            key: 'available', label: 'Open', value: available, display: String(available),
            status: 'neutral', caption: `${pct(available)}% of rooms`,
            definition: 'Rooms with no patient in the room and no case due within 45 minutes.',
        }),
    ];

    return (
        <DashboardLayout>
            <Head title="Room Status" />
            <PageContentLayout
                title="Room Status"
                subtitle={roomStatus?.operatingDay
                    ? `Simulation · Seeded operating day ${formatOperatingDay(roomStatus.operatingDay)}, replayed against the time of day`
                    : 'Simulation · Seeded operating day, replayed against the time of day'}
                headerContent={<StudyLink href="/analytics/or-utilization" label="Surgical deep dives" />}
            >
                <div className="flex flex-col gap-5">
                    <Panel>
                        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <label className={`flex items-center gap-2 text-sm ${STRONG}`}>
                                Room status
                                <select
                                    value={status}
                                    onChange={(event) => setStatus(event.target.value as 'all' | RoomState)}
                                    className="rounded-md border border-healthcare-border-control bg-healthcare-well text-sm shadow-inset dark:border-healthcare-border-control-dark dark:bg-healthcare-well-dark"
                                >
                                    <option value="all">All statuses</option>
                                    <option value="in_progress">In progress</option>
                                    <option value="delayed">Running over</option>
                                    <option value="turnover">Turnover</option>
                                    <option value="available">Open</option>
                                </select>
                            </label>
                            <button
                                type="button"
                                onClick={refresh}
                                disabled={refreshing}
                                className={`inline-flex h-10 items-center gap-2 rounded-md border border-healthcare-border-control bg-healthcare-surface px-4 text-sm font-medium shadow-raised-sm disabled:opacity-60 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark ${STRONG}`}
                            >
                                <Icon icon="heroicons:arrow-path" className="size-4" aria-hidden="true" />
                                {refreshing ? 'Refreshing…' : 'Refresh'}
                            </button>
                        </div>
                    </Panel>
                    {hasSnapshot && roomStatus?.source ? <SourceFreshnessBanner source={roomStatus.source} /> : null}
                    {failed && <p role="alert" className={`text-sm font-semibold ${CRITICAL}`}>Refresh failed. The previous snapshot may be outdated.</p>}
                    {!rooms.length ? (
                        <p role="status" className={`text-sm ${MUTED}`}>{hasSnapshot ? 'No rooms in this snapshot.' : 'Room status unavailable.'}</p>
                    ) : (
                        <>
                            <Section
                                title="Rooms now"
                                icon="heroicons:building-office-2"
                                summary={`${inUse} in use · ${available} open across all ${rooms.length} rooms`}
                            >
                                <MetricGrid metrics={roomMetrics} />
                            </Section>

                            {!visible.length && <p role="status" className={`text-sm ${MUTED}`}>No rooms match this status.</p>}

                            {late.length > 0 && (
                                <Section title="Running over" icon="heroicons:exclamation-triangle" summary={`${late.length} ${late.length === 1 ? 'room' : 'rooms'} past the scheduled duration. Check the next case in each.`}>
                                    <Panel>
                                        <ul className="divide-y divide-healthcare-border p-4 dark:divide-healthcare-border-dark">
                                            {late.map((room) => <RunningRoom key={room.number} room={room} />)}
                                        </ul>
                                    </Panel>
                                </Section>
                            )}

                            {running.length > 0 && (
                                <Section title="In progress" icon="heroicons:play-circle" summary={`${running.length} ${running.length === 1 ? 'room' : 'rooms'} within the scheduled duration`}>
                                    <Panel>
                                        <ul className="divide-y divide-healthcare-border p-4 dark:divide-healthcare-border-dark">
                                            {running.map((room) => <RunningRoom key={room.number} room={room} />)}
                                        </ul>
                                    </Panel>
                                </Section>
                            )}

                            {(waiting.length > 0 || idle.length > 0) && (
                                <Section title="Open rooms" icon="heroicons:check-circle" summary={`${waiting.length} with a later case · ${idle.length} with none`}>
                                    <Panel>
                                        <div className="p-4">
                                            {waiting.length > 0 && (
                                                <ul className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                                                    {waiting.map((room) => <OpenRoom key={room.number} room={room} />)}
                                                </ul>
                                            )}
                                            {idle.length > 0 && (
                                                <p className={`text-sm ${MUTED} ${waiting.length > 0 ? 'mt-3 border-t border-healthcare-border pt-3 dark:border-healthcare-border-dark' : ''}`}>
                                                    <span className={`font-semibold ${STRONG}`}>No later case today ({idle.length}):</span>{' '}
                                                    {idle.map(roomName).join(', ')}
                                                </p>
                                            )}
                                        </div>
                                    </Panel>
                                </Section>
                            )}
                        </>
                    )}
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
}
