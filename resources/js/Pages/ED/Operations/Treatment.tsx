import { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import BarChart from '@/Components/Dashboard/Charts/BarChart';
import { SimulatedFieldsNote } from '@/Components/Operations/OperationalDataState';
import { formatDurationMinutes } from '@/lib/duration';

// ED Treatment Board rebuilt on the gold-standard design system: the KPI wall is
// one MetricGrid of KpiTiles, the acuity-mix chart and the active treatment
// board live in Panels under Section headers. All values are server-computed
// from the live `prod` schema (TreatmentService over ed_visits). Fields with no
// source read "Not recorded" unless the server names them in `simulatedFields`.

// Maps a status tone token from TreatmentService into a healthcare-* class set.
// Status is never communicated by color alone — every badge carries an icon + label.
type Tone = 'critical' | 'warning' | 'success' | 'info';

interface ReadinessAxis {
    label: string;
    state: string;
    pendingCount: number;
    oldestAgeMinutes: number | null;
    drillHref?: string | null;
    freshness?: { status: string } | null;
}

interface TreatmentRow {
    id: string | number;
    room?: string | null;
    chiefComplaint?: string | null;
    esiLevel?: number | null;
    treatmentMinutes?: number | string | null;
    losMinutes?: number | string | null;
    dispositionMinutes?: number | string | null;
    status: string;
    statusTone: string;
    provider?: string | null;
    nurse?: string | null;
    pendingOrders?: string[] | null;
    imaging?: ReadinessAxis | null;
    lab?: ReadinessAxis | null;
    medication?: ReadinessAxis | null;
}

interface TreatmentKpi {
    value: number | string | null;
    trend?: string;
    context?: string;
}

interface TreatmentProps {
    kpis?: Partial<Record<'inTreatment' | 'awaitingDisposition' | 'boarding' | 'medianTreatmentTime', TreatmentKpi>>;
    board?: TreatmentRow[];
    acuityMix?: Array<{ esi: string; count: number }>;
    simulatedFields?: string[];
}

const STATUS_TONES: Record<Tone, { badge: string; icon: string }> = {
    critical: {
        badge: 'bg-healthcare-critical/15 text-healthcare-critical dark:text-healthcare-critical-dark',
        icon: 'heroicons:exclamation-triangle',
    },
    warning: {
        badge: 'bg-healthcare-warning/15 text-healthcare-warning dark:text-healthcare-warning-dark',
        icon: 'heroicons:clock',
    },
    success: {
        badge: 'bg-healthcare-success/15 text-healthcare-success dark:text-healthcare-success-dark',
        icon: 'heroicons:check-circle',
    },
    info: {
        badge: 'bg-healthcare-info/15 text-healthcare-info dark:text-healthcare-info-dark',
        icon: 'heroicons:bolt',
    },
};

// ESI badge palette (data-driven acuity, not status) — paired with the "ESI n" label.
const esiBadgeClass = (level: number | null | undefined): string => {
    if (level == null) {
        return 'border border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark';
    }
    if (level <= 2) {
        return 'bg-healthcare-critical/15 text-healthcare-critical dark:text-healthcare-critical-dark';
    }
    if (level === 3) {
        return 'bg-healthcare-warning/15 text-healthcare-warning dark:text-healthcare-warning-dark';
    }
    return 'bg-healthcare-success/15 text-healthcare-success dark:text-healthcare-success-dark';
};

const formatElapsed = (value: number | string | null | undefined): string => {
    if (value === null || value === undefined || value === '') return formatDurationMinutes(null);
    const minutes = Number(value);

    return formatDurationMinutes(Number.isFinite(minutes) ? Math.max(0, minutes) : null);
};

const isTone = (tone: string): tone is Tone => tone in STATUS_TONES;

const StatusBadge = ({ status, tone }: { status: string; tone: string }) => {
    const config = isTone(tone) ? STATUS_TONES[tone] : STATUS_TONES.info;
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.badge}`}
        >
            <Icon icon={config.icon} className="h-3.5 w-3.5" aria-hidden="true" />
            {status}
        </span>
    );
};

// A stale readiness axis is unknown, not blocked, exactly as the chip shows it.
const axisBlocked = (axis: ReadinessAxis | null | undefined): boolean => axis != null && axis.freshness?.status === 'fresh' && axis.state === 'blocked';
const isBlocked = (row: TreatmentRow): boolean => axisBlocked(row.imaging) || axisBlocked(row.lab) || axisBlocked(row.medication);

const UNKNOWN_READINESS = { icon: 'heroicons:question-mark-circle', label: 'Unknown', classes: 'border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark' };

const READINESS: Record<string, { icon: string; label: string; classes: string }> = {
    blocked: { icon: 'heroicons:exclamation-triangle', label: 'Blocked', classes: 'border-healthcare-critical/40 text-healthcare-critical dark:text-healthcare-critical-dark' },
    pending: { icon: 'heroicons:clock', label: 'Pending', classes: 'border-healthcare-warning/40 text-healthcare-warning dark:text-healthcare-warning-dark' },
    ready: { icon: 'heroicons:check-circle', label: 'Ready', classes: 'border-healthcare-success/40 text-healthcare-success dark:text-healthcare-success-dark' },
};

const ReadinessChip = ({ axis, countLabel }: { axis: ReadinessAxis | null | undefined; countLabel: string }) => {
    if (!axis) return <span className="text-xs text-healthcare-text-muted dark:text-healthcare-text-muted-dark">Unavailable</span>;

    const stale = axis.freshness?.status !== 'fresh';
    const state = stale ? 'unknown' : axis.state;
    const config = READINESS[state] ?? UNKNOWN_READINESS;
    const age = axis.oldestAgeMinutes === null ? 'age unavailable' : `${formatDurationMinutes(axis.oldestAgeMinutes)} oldest`;
    const content = <><Icon icon={config.icon} className="h-3.5 w-3.5" aria-hidden="true" /><span>{axis.pendingCount} {countLabel} · {age}</span></>;
    const className = `inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${config.classes}`;
    const label = `Open ${axis.label}: ${config.label}. ${axis.pendingCount} pending, ${age}.`;

    return axis.drillHref ? <Link href={axis.drillHref} aria-label={label} className={className}>{content}</Link> : <span aria-label={label} className={className}>{content}</span>;
};

const NotRecorded = () => (
    <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Not recorded</span>
);

const Treatment = ({ kpis = {}, board = [], acuityMix = [], simulatedFields = [] }: TreatmentProps) => {
    const rows = Array.isArray(board) ? board : [];
    const hasPatients = rows.length > 0;

    // The board opens on the patients someone has to act on: a disposition is
    // set (boarding, admit, transfer, discharge) or imaging, lab or medication
    // is blocking the next step. Everyone else is one click away.
    const needsAction = rows.filter((r) => r.status !== 'In Treatment' || isBlocked(r));
    const [view, setView] = useState(() => (needsAction.length > 0 ? 'action' : 'all'));
    const views = [
        { key: 'action', label: 'Needs action', rows: needsAction },
        { key: 'other', label: 'No blocker', rows: rows.filter((r) => !needsAction.includes(r)) },
        { key: 'all', label: 'All', rows },
    ];
    const visible = views.find((v) => v.key === view)?.rows ?? rows;

    // Disposition mix straight off the board rows — the overview line answers
    // "where is everyone in the pipeline" without scanning the table.
    const countWithStatus = (status: string): number => rows.filter((row) => row.status === status).length;
    const mixSummary = [
        `${countWithStatus('In Treatment')} in treatment`,
        `${countWithStatus('Boarding')} boarding`,
        `${countWithStatus('Transfer Pending')} transfer pending`,
        `${countWithStatus('Discharge Ready')} discharge ready`,
    ].join(' · ');

    const inTreatment: TreatmentKpi = kpis.inTreatment ?? { value: 0, trend: 'flat', context: '' };
    const awaitingDisposition: TreatmentKpi = kpis.awaitingDisposition ?? { value: 0, trend: 'flat', context: '' };
    const boarding: TreatmentKpi = kpis.boarding ?? { value: 0, trend: 'flat', context: '' };
    const medianTreatment: TreatmentKpi = kpis.medianTreatmentTime ?? { value: null, context: '' };

    const kpiMetrics = [
        metric({
            key: 'in-treatment', label: 'In Treatment', value: Number(inTreatment.value ?? 0),
            status: 'info', caption: inTreatment.context || undefined,
            definition: 'Patients currently being seen by a provider in a treatment room.',
        }),
        metric({
            key: 'awaiting-disposition', label: 'Awaiting Disposition', value: Number(awaitingDisposition.value ?? 0),
            status: Number(awaitingDisposition.value ?? 0) > 0 ? 'warning' : 'success', goodWhenDown: true,
            caption: awaitingDisposition.context || undefined,
            definition: 'Patients seen by a provider but not yet dispositioned (admit / discharge / transfer).',
        }),
        metric({
            key: 'boarding', label: 'Boarding', value: Number(boarding.value ?? 0),
            status: Number(boarding.value ?? 0) > 0 ? 'critical' : 'success', goodWhenDown: true,
            caption: boarding.context || undefined,
            definition: 'Admitted patients held in the ED awaiting an inpatient bed.',
        }),
        metric({
            key: 'median-treatment', label: 'Median Treatment Time', value: Number(medianTreatment.value ?? 0),
            display: medianTreatment.value == null ? '—' : formatElapsed(medianTreatment.value), goodWhenDown: true, status: 'neutral',
            caption: medianTreatment.context || undefined,
            definition: 'Median time patients have spent in active treatment.',
        }),
    ];

    const acuityChartData = useMemo(
        () => ({
            labels: (acuityMix ?? []).map((bucket) => bucket.esi),
            datasets: [
                {
                    label: 'Patients in treatment',
                    data: (acuityMix ?? []).map((bucket) => bucket.count),
                    backgroundColor: 'rgb(var(--color-healthcare-info))',
                    borderRadius: 4,
                    barPercentage: 0.6,
                    categoryPercentage: 0.7,
                },
            ],
        }),
        [acuityMix]
    );

    const acuityChartOptions = useMemo(
        () => ({
            plugins: { legend: { display: false } },
            scales: { y: { ticks: { precision: 0 } } },
        }),
        []
    );

    return (
        <DashboardLayout>
            <Head title="ED Treatment - ZephyrusOR" />
            <PageContentLayout
                title="ED Treatment Board"
                subtitle="Patients in active treatment — disposition tracking and care-team assignment"
                headerContent={null}
            >
                <div className="flex flex-col gap-5">
                    <SimulatedFieldsNote fields={simulatedFields} />
                    <Section title="Treatment overview" icon="heroicons:user-group"
                             summary={mixSummary}>
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <Section title="Treatment Cohort by Acuity" icon="heroicons:chart-bar"
                             summary="ESI distribution of patients currently in treatment">
                        <Panel className="p-4">
                            {hasPatients ? (
                                <div className="h-56">
                                    <BarChart data={acuityChartData} options={acuityChartOptions} />
                                </div>
                            ) : (
                                <EmptyState message="No active treatment cohort to chart." icon="heroicons:chart-bar" />
                            )}
                        </Panel>
                    </Section>

                    <Section title="Active Treatment Board" icon="heroicons:clipboard-document-list"
                             summary={hasPatients
                                 ? `${rows.length} patient${rows.length === 1 ? '' : 's'} with a provider, not yet departed`
                                 : 'Live patients with a provider, not yet departed'}
                             actions={hasPatients ? (
                                 <div className="flex gap-2">
                                     {views.map((v) => (
                                         <button
                                             key={v.key}
                                             type="button"
                                             aria-pressed={view === v.key}
                                             onClick={() => setView(v.key)}
                                             className={`rounded-full border px-3 py-1 text-sm tabular-nums ${
                                                 view === v.key
                                                     ? 'border-healthcare-primary bg-healthcare-well text-healthcare-text-primary dark:border-healthcare-primary-dark dark:bg-healthcare-well-dark dark:text-healthcare-text-primary-dark'
                                                     : 'border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark'
                                             }`}
                                         >
                                             {v.label} ({v.rows.length})
                                         </button>
                                     ))}
                                 </div>
                             ) : undefined}>
                        <Panel className="p-0">
                            {hasPatients && visible.length === 0 ? (
                                <EmptyState message="No patients in this view." icon="heroicons:check-badge" />
                            ) : hasPatients ? (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                                        <thead>
                                            <tr>
                                                {[
                                                    ['Visit', 'left'],
                                                    ['Chief Complaint', 'left'],
                                                    ['ESI', 'left'],
                                                    ['In Treatment', 'right'],
                                                    ['Total LOS', 'right'],
                                                    ['Since Dispo', 'right'],
                                                    ['Status', 'left'],
                                                    ['Care Team', 'left'],
                                                    ['Pending Orders', 'left'],
                                                    ['Imaging', 'left'],
                                                    ['Lab', 'left'],
                                                    ['Medication', 'left'],
                                                ].map(([h, align]) => (
                                                    <th key={h} className={`px-4 py-3 text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-${align}`}>
                                                        {h}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                                            {visible.map((patient) => (
                                                <tr
                                                    key={patient.id}
                                                    className="transition-colors duration-200 hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark"
                                                >
                                                    <td className="px-4 py-3 text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                        <div className="tabular-nums">{patient.id}</div>
                                                        <div className="text-xs font-normal text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                            {patient.room ?? 'Room not recorded'}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                        {patient.chiefComplaint ?? <NotRecorded />}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${esiBadgeClass(
                                                                patient.esiLevel
                                                            )}`}
                                                        >
                                                            {patient.esiLevel == null ? 'No ESI' : `ESI ${patient.esiLevel}`}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-sm tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                        {formatElapsed(patient.treatmentMinutes)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                        {formatElapsed(patient.losMinutes)}
                                                    </td>
                                                    <td
                                                        className={`px-4 py-3 text-right text-sm tabular-nums ${
                                                            Number(patient.dispositionMinutes ?? 0) > 60
                                                                ? 'font-medium text-healthcare-warning dark:text-healthcare-warning-dark'
                                                                : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                                                        }`}
                                                    >
                                                        {patient.dispositionMinutes != null
                                                            ? formatElapsed(patient.dispositionMinutes)
                                                            : '—'}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <StatusBadge
                                                            status={patient.status}
                                                            tone={patient.statusTone}
                                                        />
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                        {patient.provider || patient.nurse ? (
                                                            <div className="flex flex-col">
                                                                <span>{patient.provider ?? 'Provider not recorded'}</span>
                                                                <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                                    {patient.nurse ?? 'Nurse not recorded'}
                                                                </span>
                                                            </div>
                                                        ) : <NotRecorded />}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                        {patient.pendingOrders == null ? <NotRecorded /> : patient.pendingOrders.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {patient.pendingOrders.map((order) => (
                                                                    <span
                                                                        key={`${patient.id}-${order}`}
                                                                        className="inline-flex items-center rounded-md bg-healthcare-background px-2 py-0.5 text-xs text-healthcare-text-secondary dark:bg-healthcare-background-dark dark:text-healthcare-text-secondary-dark"
                                                                    >
                                                                        {order}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-healthcare-text-muted dark:text-healthcare-text-muted-dark">
                                                                None
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <ReadinessChip axis={patient.imaging} countLabel="imaging" />
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <ReadinessChip axis={patient.lab} countLabel="pending" />
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <ReadinessChip axis={patient.medication} countLabel="medication" />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <EmptyState
                                    message="No patients in active treatment — every patient seen by a provider has been dispositioned and departed."
                                    icon="heroicons:check-badge"
                                />
                            )}
                        </Panel>
                    </Section>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
};

export default Treatment;
