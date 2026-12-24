import { useState, type FormEvent } from 'react';
import { Head } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, Sparkles } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface EvsQueueItem {
  evsRequestId: number;
  requestUuid: string;
  requestType: string;
  priority: 'stat' | 'urgent' | 'routine';
  status: string;
  locationLabel: string | null;
  turnType: string | null;
  isolationRequired: boolean;
  assignedTo: string | null;
  neededAt: string | null;
  requestedAt: string | null;
  atRisk?: boolean;
}

interface EvsOverview {
  metrics: {
    active: number;
    at_risk: number;
    completed_today: number;
    stat: number;
    dirty_bed_turnovers: number;
    isolation_cleans: number;
  };
  by_type: Record<string, number>;
  by_status: Record<string, number>;
  queue: EvsQueueItem[];
  resource_options?: { id?: string; name?: string; label?: string }[];
}

interface Props {
  initialOverview: EvsOverview;
  turnaroundStats: { avg_min: number | null; p90_min: number | null; completed: number };
  units: { unitId: number; name: string; abbreviation: string }[];
  canManageEvs: boolean;
}

const TURN_LABELS: Record<string, string> = {
  standard: 'Standard Clean',
  isolation: 'Isolation Terminal Clean',
  sporicidal: 'Sporicidal (C. diff)',
  airborne: 'Airborne Negative-Pressure Settle + Clean',
  uv_c: 'UV-C Disinfection',
  stat_turnover: 'STAT Turnover',
};

export default function FlowBoard({ initialOverview, turnaroundStats, units, canManageEvs }: Props) {
  const qc = useQueryClient();
  const [locationLabel, setLocationLabel] = useState('');
  const [unitId, setUnitId] = useState<string>(units[0] ? String(units[0].unitId) : '');
  const [priority, setPriority] = useState<'stat' | 'urgent' | 'routine'>('urgent');
  const [turnType, setTurnType] = useState('standard');
  const [isolationRequired, setIsolationRequired] = useState(false);

  const { data: overview = initialOverview, isFetching } = useQuery<EvsOverview>({
    queryKey: ['evs', 'overview'],
    queryFn: async () => {
      const res = await axios.get('/api/evs/overview');
      return res.data.data ?? res.data;
    },
    initialData: initialOverview,
    refetchInterval: 20_000,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await axios.post('/api/evs/requests', {
        request_type: 'bed_clean',
        priority,
        unit_id: unitId ? Number(unitId) : null,
        location_label: locationLabel.trim(),
        turn_type: turnType,
        isolation_required: isolationRequired,
      });
    },
    onSuccess: () => {
      setLocationLabel('');
      setIsolationRequired(false);
      void qc.invalidateQueries({ queryKey: ['evs', 'overview'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await axios.post(`/api/evs/requests/${id}/status`, { status });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['evs', 'overview'] });
    },
  });

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!locationLabel.trim()) return;
    createMutation.mutate();
  }

  return (
    <AuthenticatedLayout>
      <Head title="EVS & Bed Turnover" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                EVS &amp; Infection-Control Bed Turnover
              </h1>
              <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Live environmental services queue tracking dirty-to-ready bed turns, isolation terminal protocols, and SLA risk.
              </p>
            </div>
            {isFetching ? (
              <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Syncing queue…
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Active Turns</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {overview.metrics.active}
              </p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">At SLA Risk</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${overview.metrics.at_risk > 0 ? 'text-healthcare-critical dark:text-healthcare-critical-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>
                {overview.metrics.at_risk}
              </p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Isolation Terminal</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${overview.metrics.isolation_cleans > 0 ? 'text-healthcare-warning dark:text-healthcare-warning-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>
                {overview.metrics.isolation_cleans}
              </p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">STAT Priority</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {overview.metrics.stat}
              </p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Avg Turnaround</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {turnaroundStats.avg_min !== null ? `${Math.round(turnaroundStats.avg_min)}m` : '—'}
              </p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Completed Today</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-success dark:text-healthcare-success-dark">
                {overview.metrics.completed_today}
              </p>
            </Surface>
          </div>

          {canManageEvs ? (
            <Surface className="p-4">
              <h2 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Dispatch Bed Turnover Request
              </h2>
              <form onSubmit={handleCreate} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-6">
                <input
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="Room / Bed (e.g. 4E-12)"
                  required
                  className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
                />
                <select
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
                >
                  {units.map((u) => (
                    <option key={u.unitId} value={String(u.unitId)}>{u.abbreviation} — {u.name}</option>
                  ))}
                </select>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'stat' | 'urgent' | 'routine')}
                  className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
                >
                  <option value="stat">STAT</option>
                  <option value="urgent">Urgent</option>
                  <option value="routine">Routine</option>
                </select>
                <select
                  value={turnType}
                  onChange={(e) => setTurnType(e.target.value)}
                  className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
                >
                  <option value="standard">Standard Clean</option>
                  <option value="isolation">Isolation Terminal</option>
                  <option value="sporicidal">Sporicidal (C. diff)</option>
                  <option value="airborne">Airborne Negative Pressure</option>
                  <option value="uv_c">UV-C Disinfection</option>
                </select>
                <label className="flex items-center gap-2 text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  <input
                    type="checkbox"
                    checked={isolationRequired}
                    onChange={(e) => setIsolationRequired(e.target.checked)}
                  />
                  Isolation protocol
                </label>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-md bg-healthcare-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Dispatching…' : 'Create Turn'}
                </button>
              </form>
            </Surface>
          ) : null}

          <Surface className="p-4">
            <div className="flex items-center justify-between border-b border-healthcare-border pb-3 dark:border-healthcare-border-dark">
              <h2 className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Active EVS Queue
              </h2>
              <span className="text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                {overview.queue.length} active
              </span>
            </div>

            {overview.queue.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto size-7 text-healthcare-success dark:text-healthcare-success-dark" aria-hidden="true" />
                <p className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  No dirty beds or EVS turns pending.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                {overview.queue.map((item) => (
                  <li key={item.requestUuid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-start gap-3">
                      {item.isolationRequired ? (
                        <ShieldAlert className="mt-0.5 size-4 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                      ) : item.atRisk ? (
                        <AlertTriangle className="mt-0.5 size-4 text-healthcare-critical dark:text-healthcare-critical-dark" aria-hidden="true" />
                      ) : (
                        <Sparkles className="mt-0.5 size-4 text-healthcare-info dark:text-healthcare-info-dark" aria-hidden="true" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {item.locationLabel ?? `Request #${item.evsRequestId}`}
                          <span className="ml-2 rounded border border-healthcare-border px-1.5 py-0.5 text-xs font-medium uppercase dark:border-healthcare-border-dark">
                            {item.priority}
                          </span>
                          {item.isolationRequired ? (
                            <span className="ml-1.5 rounded border border-healthcare-warning/40 px-1.5 py-0.5 text-xs font-medium text-healthcare-warning dark:border-healthcare-warning-dark/40 dark:text-healthcare-warning-dark">
                              Isolation
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          <span>{TURN_LABELS[item.turnType ?? 'standard'] ?? item.turnType ?? 'Standard Clean'}</span>
                          <span>·</span>
                          <span>Status: {item.status}</span>
                          {item.assignedTo ? (
                            <>
                              <span>·</span>
                              <span>Assigned: {item.assignedTo}</span>
                            </>
                          ) : null}
                          <Clock className="ml-1 inline size-3" aria-hidden="true" />
                        </p>
                      </div>
                    </div>

                    {canManageEvs ? (
                      <div className="flex items-center gap-2">
                        {item.status !== 'in_progress' ? (
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() => statusMutation.mutate({ id: item.evsRequestId, status: 'in_progress' })}
                            className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Start Clean
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: item.evsRequestId, status: 'completed' })}
                          className="rounded-md bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Mark Clean &amp; Ready
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
