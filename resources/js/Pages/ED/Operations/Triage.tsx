import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Icon } from '@iconify/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { StudyLink } from '@/Components/Common/StudyLink';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import { SimulatedFieldsNote } from '@/Components/Operations/OperationalDataState';
import { formatDurationMinutes } from '@/lib/duration';

// ED Triage rebuilt on the gold-standard design system: the KPI wall is one
// MetricGrid of KpiTiles, the triage board and the acuity/longest-wait sidebars
// live in Panels under Section headers. All values are server-computed from the
// live `prod` schema (TriageService over ed_visits). Fields with no source read
// "Not recorded" unless the server names them in `simulatedFields`.

// ESI badge palette. Acuity is data-driven (a sanctioned, non-status use of the
// scale) but still pairs the number with the tier label in the cell beside it.
type Tone = 'critical' | 'warning' | 'success' | 'info';

interface EsiTier {
    esi: number;
    label: string;
    count: number;
    medianWaitMinutes?: number | null;
    targetMinutes: number;
    overTarget?: number | null;
}

interface TriageRow {
    id: string | number;
    patientRef?: string | null;
    esi?: number | null;
    esiLabel?: string | null;
    chiefComplaint?: string | null;
    triageRoom?: string | null;
    arrivedAt?: string | null;
    waitMinutes?: number | string | null;
    overTarget?: boolean | null;
    status: string;
    statusTone: string;
}

interface TriageKpis {
    inQueue: number;
    awaitingTriage: number;
    awaitingProvider: number;
    highAcuity: number;
    longestWaitMinutes: number;
    medianDoorToTriage: number | null;
    overTarget: number;
    withoutEsi: number;
}

interface TriageProps {
    kpis?: Partial<TriageKpis>;
    esiBreakdown?: EsiTier[];
    longestWaits?: TriageRow[];
    queue?: TriageRow[];
    simulatedFields?: string[];
}

const ESI_BADGE: Record<number, string> = {
    1: 'bg-healthcare-critical/15 text-healthcare-critical dark:text-healthcare-critical-dark',
    2: 'bg-healthcare-critical/15 text-healthcare-critical dark:text-healthcare-critical-dark',
    3: 'bg-healthcare-warning/15 text-healthcare-warning dark:text-healthcare-warning-dark',
    4: 'bg-healthcare-info/15 text-healthcare-info dark:text-healthcare-info-dark',
    5: 'bg-healthcare-success/15 text-healthcare-success dark:text-healthcare-success-dark',
};

// Status tone -> icon. Status is NEVER conveyed by color alone; every badge
// pairs the tone with an icon + text label.
const TONE_ICON: Record<Tone, string> = {
    critical: 'heroicons:exclamation-triangle',
    warning: 'heroicons:clock',
    success: 'heroicons:check-circle',
    info: 'heroicons:user-plus',
};

const TONE_TEXT: Record<Tone, string> = {
    critical: 'text-healthcare-critical dark:text-healthcare-critical-dark',
    warning: 'text-healthcare-warning dark:text-healthcare-warning-dark',
    success: 'text-healthcare-success dark:text-healthcare-success-dark',
    info: 'text-healthcare-info dark:text-healthcare-info-dark',
};

const TONE_BG: Record<Tone, string> = {
    critical: 'bg-healthcare-critical/15 dark:bg-healthcare-critical-dark/20',
    warning: 'bg-healthcare-warning/15 dark:bg-healthcare-warning-dark/20',
    success: 'bg-healthcare-success/15 dark:bg-healthcare-success-dark/20',
    info: 'bg-healthcare-info/15 dark:bg-healthcare-info-dark/20',
};

const IN_TREATMENT = 'In Treatment';

const formatWait = (value: number | string | null | undefined): string => {
    if (value === null || value === undefined || value === '') return formatDurationMinutes(null);
    const minutes = Number(value);

    return formatDurationMinutes(Number.isFinite(minutes) ? Math.max(0, minutes) : null);
};

const formatClock = (iso: string | null | undefined): string => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
};

const EsiBadge = ({ esi, label }: { esi: number | null | undefined; label?: string | null }) => (
    <span className="inline-flex items-center gap-1.5">
        <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                (esi != null ? ESI_BADGE[esi] : undefined) ?? 'border border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark'
            }`}
        >
            {esi ?? <><span aria-hidden="true">?</span><span className="sr-only">{label ? '' : 'No ESI recorded'}</span></>}
        </span>
        {label && (
            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                {label}
            </span>
        )}
    </span>
);

const NotRecorded = () => (
    <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Not recorded</span>
);

const toTone = (tone: string): Tone => (tone in TONE_ICON ? (tone as Tone) : 'info');

const StatusBadge = ({ status, tone }: { status: string; tone: string }) => {
    const key = toTone(tone);
    const icon = TONE_ICON[key];
    const text = TONE_TEXT[key];
    const bg = TONE_BG[key];
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${bg} ${text}`}
        >
            <Icon icon={icon} className="h-3.5 w-3.5" aria-hidden="true" />
            {status}
        </span>
    );
};

// Horizontal ESI distribution bar — categorical, data-driven heights, paired
// with explicit counts so it reads without relying on color. Each tier also
// carries its median wait vs target and a breach callout ("2 over 15m") — the
// per-tier accountability read, not just the mix.
const EsiDistribution = ({ breakdown }: { breakdown: EsiTier[] }) => {
    const max = Math.max(1, ...breakdown.map((b) => b.count));
    return (
        <div className="space-y-3">
            {breakdown.map((b) => (
                <div key={b.esi} className="flex items-center gap-3">
                    <div className="w-28 shrink-0">
                        <EsiBadge esi={b.esi} label={b.label} />
                    </div>
                    <div className="flex-1">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-healthcare-background dark:bg-healthcare-background-dark">
                            <div
                                className={`h-full rounded-full ${
                                    b.esi <= 2
                                        ? 'bg-healthcare-critical dark:bg-healthcare-critical-dark'
                                        : b.esi === 3
                                          ? 'bg-healthcare-warning dark:bg-healthcare-warning-dark'
                                          : 'bg-healthcare-info dark:bg-healthcare-info-dark'
                                }`}
                                style={{ width: `${(b.count / max) * 100}%` }}
                            />
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            <span>
                                {b.medianWaitMinutes != null
                                    ? `median ${formatDurationMinutes(b.medianWaitMinutes)} · target ${formatDurationMinutes(b.targetMinutes)}`
                                    : `target ${formatDurationMinutes(b.targetMinutes)}`}
                            </span>
                            {(b.overTarget ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-1 font-medium text-healthcare-warning dark:text-healthcare-warning-dark">
                                    <Icon icon="heroicons:exclamation-circle" className="h-3.5 w-3.5" aria-hidden="true" />
                                    {b.overTarget} over {formatDurationMinutes(b.targetMinutes)}
                                </span>
                            )}
                        </div>
                    </div>
                    <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {b.count}
                    </span>
                </div>
            ))}
        </div>
    );
};

export default function Triage({
    kpis = {},
    esiBreakdown = [],
    longestWaits = [],
    queue = [],
    simulatedFields = [],
}: TriageProps) {
    const k: TriageKpis = {
        inQueue: 0,
        awaitingTriage: 0,
        awaitingProvider: 0,
        highAcuity: 0,
        longestWaitMinutes: 0,
        medianDoorToTriage: null,
        overTarget: 0,
        withoutEsi: 0,
        ...kpis,
    };
    const doorToTriage = k.medianDoorToTriage;

    // The board opens on the patients still waiting; those already with a
    // provider are one click away.
    const waiting = queue.filter((p) => p.status !== IN_TREATMENT);
    const [view, setView] = useState(() => (waiting.length > 0 ? 'waiting' : 'all'));
    const views = [
        { key: 'waiting', label: 'Waiting', rows: waiting },
        { key: 'treatment', label: 'In treatment', rows: queue.filter((p) => p.status === IN_TREATMENT) },
        { key: 'all', label: 'All', rows: queue },
    ];
    const visible = views.find((v) => v.key === view)?.rows ?? queue;

    const kpiMetrics = [
        metric({
            key: 'in-queue', label: 'In Queue', value: Number(k.inQueue ?? 0), status: 'info',
            caption: 'Patients currently in the ED',
            definition: 'Patients currently present in the Emergency Department.',
        }),
        metric({
            key: 'high-acuity', label: 'High Acuity (ESI 1-2)', value: Number(k.highAcuity ?? 0),
            // An unscored patient could be high acuity, so zero is not a clean result.
            status: k.highAcuity > 0 ? 'critical' : k.withoutEsi > 0 ? 'neutral' : 'success', goodWhenDown: true,
            caption: k.withoutEsi > 0 ? `Emergent / resuscitation · ${k.withoutEsi} without an ESI` : 'Emergent / resuscitation',
            definition: 'Patients triaged at ESI 1 or 2 — emergent / resuscitation acuity.',
        }),
        metric({
            key: 'longest-wait', label: 'Longest Wait', value: Number(k.longestWaitMinutes ?? 0),
            display: formatWait(k.longestWaitMinutes), goodWhenDown: true,
            status: (k.longestWaitMinutes ?? 0) > 60 ? 'warning' : 'success',
            caption: `${k.overTarget ?? 0} over target`,
            definition: 'Current wait of the patient who has waited longest.',
        }),
        metric({
            key: 'door-to-triage', label: 'Median Door-to-Triage', value: Number(doorToTriage ?? 0),
            display: doorToTriage === null ? '—' : formatWait(doorToTriage), target: 10, targetDisplay: formatWait(10), goodWhenDown: true,
            status: doorToTriage === null ? 'neutral' : doorToTriage <= 10 ? 'success' : 'warning',
            caption: doorToTriage === null ? 'No triaged arrivals in 24 h' : `Target: ${formatWait(10)}`,
            definition: `Median time from arrival to triage completion. Target ${formatWait(10)}.`,
        }),
    ];

    return (
        <DashboardLayout>
            <Head title="Triage - Emergency" />
            <PageContentLayout
                title="ED Triage"
                subtitle="Live triage queue, acuity mix, and patient prioritization"
                headerContent={<StudyLink href="/ed/analytics/wait-time" label="View trends" />}
            >
                <div className="flex flex-col gap-5">
                    <SimulatedFieldsNote fields={simulatedFields} />
                    <Section title="Triage overview" icon="heroicons:user-group"
                             summary={`${k.inQueue ?? 0} in queue · ${k.highAcuity ?? 0} high acuity`}>
                        <MetricGrid metrics={kpiMetrics} />
                    </Section>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                        <Section title="Triage Queue" icon="heroicons:clipboard-document-list"
                                 summary={`${visible.length} of ${queue.length} patients · by acuity, then longest wait`}
                                 className="lg:col-span-2"
                                 actions={queue.length > 0 ? (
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
                                {queue.length === 0 ? (
                                    <EmptyState
                                        message="Triage queue is clear — no patients are currently waiting in the Emergency Department."
                                        icon="heroicons:check-badge"
                                    />
                                ) : visible.length === 0 ? (
                                    <EmptyState message="No patients in this view." icon="heroicons:check-badge" />
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                                            <thead>
                                                <tr>
                                                    {['Patient', 'ESI', 'Chief Complaint', 'Room', 'Arrived', 'Wait', 'Status'].map((h, i) => (
                                                        <th key={h} className={`px-4 py-3 text-xs font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark ${i === 5 ? 'text-right' : 'text-left'}`}>{h}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                                                {visible.map((p) => (
                                                    <tr
                                                        key={p.id}
                                                        className="transition-colors duration-150 hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark"
                                                    >
                                                        <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                            <div className="font-medium">Visit {p.id}</div>
                                                            <div className="text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                                {p.patientRef}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 text-sm">
                                                            <EsiBadge esi={p.esi} label={p.esiLabel} />
                                                        </td>
                                                        <td className="px-4 py-3 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{p.chiefComplaint ?? <NotRecorded />}</td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                            {p.triageRoom ?? <NotRecorded />}
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                            {formatClock(p.arrivedAt)}
                                                        </td>
                                                        <td className="px-4 py-3 text-right text-sm">
                                                            <span
                                                                className={`tabular-nums font-medium ${
                                                                    p.overTarget
                                                                        ? 'text-healthcare-warning dark:text-healthcare-warning-dark'
                                                                        : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                                                                }`}
                                                            >
                                                                {formatWait(p.waitMinutes)}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 text-sm">
                                                            <StatusBadge status={p.status} tone={p.statusTone} />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </Panel>
                        </Section>

                        <div className="flex flex-col gap-5">
                            <Section title="Acuity Mix" icon="heroicons:chart-bar"
                                     summary="Active queue by ESI level">
                                <Panel className="p-4">
                                    {esiBreakdown.length === 0 ? (
                                        <EmptyState message="No acuity data available." icon="heroicons:chart-bar" />
                                    ) : (
                                        <EsiDistribution breakdown={esiBreakdown} />
                                    )}
                                </Panel>
                            </Section>

                            <Section title="Longest Waits" icon="heroicons:clock"
                                     summary="Watch-list, by current wait">
                                <Panel className="p-4">
                                    {longestWaits.length === 0 ? (
                                        <EmptyState message="No patients waiting." icon="heroicons:clock" />
                                    ) : (
                                        <ul className="space-y-2">
                                            {longestWaits.map((p) => (
                                                <li
                                                    key={p.id}
                                                    className="flex items-center justify-between gap-3 rounded-md p-2 transition-colors duration-150 hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark"
                                                >
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <EsiBadge esi={p.esi} />
                                                        <div className="min-w-0">
                                                            <div className="truncate text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                                                                Visit {p.id}
                                                            </div>
                                                            <div className="truncate text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                                                {p.chiefComplaint ?? p.status}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span
                                                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                                                            p.overTarget
                                                                ? 'text-healthcare-warning dark:text-healthcare-warning-dark'
                                                                : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                                                        }`}
                                                    >
                                                        {formatWait(p.waitMinutes)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </Panel>
                            </Section>
                        </div>
                    </div>
                </div>
            </PageContentLayout>
        </DashboardLayout>
    );
}
