import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { StudyLink } from '@/Components/Common/StudyLink';
import { Section, MetricGrid, Panel, metric } from '@/Components/system';
import RoomStatusCard from '@/Components/RoomStatus/RoomStatusCard';
import RoomDetailsModal from '@/Components/RoomStatus/RoomDetailsModal';
import { SourceFreshnessBanner } from '@/Components/Operations/OperationalDataState';
import { formatOperatingDay } from '@/features/operations/operatingDay';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';

const SNAPSHOT = ['roomStatus'];

const RoomStatus = ({ roomStatus = null }) => {
    const [status, setStatus] = useState('all');
    const [selectedNumber, setSelectedNumber] = useState(null);
    const { refreshing, failed, refresh: reload } = useSnapshotRefresh(SNAPSHOT);
    const hasSnapshot = Array.isArray(roomStatus?.rooms);
    const rooms = hasSnapshot ? roomStatus.rooms : [];
    const visible = status === 'all' ? rooms : rooms.filter(room => room.status === status);
    const selectedRoom = visible.find(room => room.number === selectedNumber);
    const refresh = () => {
        setSelectedNumber(null);
        reload();
    };

    const stats = {
        total: rooms.length,
        inUse: rooms.filter(r => r.status === 'in_progress' || r.status === 'delayed').length,
        available: rooms.filter(r => r.status === 'available').length,
        turnover: rooms.filter(r => r.status === 'turnover').length
    };

    const occupancyPct = stats.total > 0 ? Math.round((stats.inUse / stats.total) * 100) : 0;
    const availabilityPct = stats.total > 0 ? Math.round((stats.available / stats.total) * 100) : 0;

    // Board summary KPIs — counts derived from the room list. No underlying
    // time series exists, so no sparkline is fabricated; occupancy/availability
    // shares carry as captions, mirroring the old MetricsCard trend labels.
    const roomMetrics = [
        metric({
            key: 'total-rooms', label: 'Total Rooms', value: stats.total, display: String(stats.total),
            status: 'neutral', definition: 'Operating rooms on the board.',
        }),
        metric({
            key: 'in-use', label: 'In Use', value: stats.inUse, display: String(stats.inUse),
            status: 'info', caption: `${occupancyPct}% occupancy`,
            definition: 'Rooms with a case in progress (or delayed).',
        }),
        metric({
            key: 'available', label: 'Available', value: stats.available, display: String(stats.available),
            status: 'success', caption: `${availabilityPct}% availability`,
            definition: 'Rooms clean and ready for the next case.',
        }),
        metric({
            key: 'turnovers', label: 'Turnovers', value: stats.turnover, display: String(stats.turnover),
            status: 'warning', definition: 'Rooms being cleaned/reset between cases.',
        }),
    ];

    return (
        <DashboardLayout>
            <Head title="Room Status" />
            <PageContentLayout
                title="Room Status"
                subtitle={roomStatus?.operatingDay
                    ? `Simulation · Seeded operating day ${formatOperatingDay(roomStatus.operatingDay)} with simulated timing and case details`
                    : 'Simulation · Seeded operating day with simulated timing and case details'}
                headerContent={<StudyLink href="/analytics/or-utilization" label="Surgical deep dives" />}
            >
                <div className="flex flex-col gap-5">
                    <Panel>
                        <div className="flex items-center justify-between flex-wrap gap-3 p-4">
                            <label className="flex items-center gap-2 text-sm">
                                Room status
                                <select
                                    value={status}
                                    onChange={(event) => setStatus(event.target.value)}
                                    className="rounded-full text-sm bg-healthcare-surface dark:bg-healthcare-surface-dark"
                                >
                                    <option value="all">All statuses</option>
                                    <option value="in_progress">In progress</option>
                                    <option value="delayed">Delayed</option>
                                    <option value="turnover">Turnover</option>
                                    <option value="available">Available</option>
                                </select>
                            </label>
                            <button type="button" onClick={refresh} disabled={refreshing}
                                    className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm">
                                <Icon icon="heroicons:arrow-path" aria-hidden="true" />
                                {refreshing ? 'Refreshing…' : 'Refresh'}
                            </button>
                        </div>
                    </Panel>
                    {hasSnapshot && roomStatus.source ? <SourceFreshnessBanner source={roomStatus.source} /> : null}
                    {failed && <p role="alert">Refresh failed. The previous snapshot may be outdated.</p>}
                    {!rooms.length ? (
                        <p role="status">{hasSnapshot ? 'No rooms in this snapshot.' : 'Room status unavailable.'}</p>
                    ) : (
                        <>
                            <Section title="Board summary" icon="heroicons:building-office-2"
                                     summary={`${stats.inUse} in use · ${stats.available} available across all ${stats.total} rooms`}>
                                <MetricGrid metrics={roomMetrics} />
                            </Section>
                            <Section title="Room Status Board" icon="heroicons:squares-2x2"
                                     summary={`Showing ${visible.length} of ${stats.total} rooms`}>
                                <Panel>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
                                        {!visible.length && <p role="status">No rooms match this status.</p>}
                                        {visible.map(room => (
                                            <RoomStatusCard
                                                key={room.number}
                                                room={room}
                                                onClick={() => setSelectedNumber(room.number)}
                                            />
                                        ))}
                                    </div>
                                </Panel>
                            </Section>
                        </>
                    )}
                </div>

                {/* Room Details Modal */}
                {selectedRoom && (
                    <RoomDetailsModal
                        room={selectedRoom}
                        onClose={() => setSelectedNumber(null)}
                    />
                )}
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default RoomStatus;
