import { useCallback, useEffect, useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { approveEddyDraft, fetchEddyRail } from '@/features/eddy/api';
import type { EddyRailSnapshot } from '@/features/eddy/schemas';
import { useEddyStore } from '@/stores/eddyStore';

interface EddyLiveRailProps {
  surface: string;
  onRunPrompt: (prompt: string) => void;
  onRunHuddlePrep: () => void;
}

function formatCountdown(endsAt: number, now: number): string {
  const rem = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const h = Math.floor(rem / 3600);
  const m = Math.floor((rem % 3600) / 60);
  const s = rem % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function displayNum(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  return String(val);
}

/**
 * Right Live Operational Context Rail displayed in Expanded Command Mode
 * (adapted from DayFlow Glance's GlanceRail).
 * Surfaces live capacity KPIs, honest source freshness badges, pending Eddy
 * approvals, shift tasks, Waiting-On dependencies, active timers, and 1-click triggers.
 */
export function EddyLiveRail({ surface, onRunPrompt, onRunHuddlePrep }: EddyLiveRailProps) {
  const shiftTasks = useEddyStore((s) => s.shiftTasks);
  const waitingOn = useEddyStore((s) => s.waitingOn);
  const timers = useEddyStore((s) => s.timers);
  const toggleShiftTask = useEddyStore((s) => s.toggleShiftTask);
  const toggleWaitingOn = useEddyStore((s) => s.toggleWaitingOn);
  const cancelTimer = useEddyStore((s) => s.cancelTimer);

  const [rail, setRail] = useState<EddyRailSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEddyRail(surface);
      setRail(data);
    } catch {
      setError('Live rail telemetry unavailable.');
    } finally {
      setLoading(false);
    }
  }, [surface]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timers.length]);

  const handleQuickApprove = async (approvalUuid: string, version: number) => {
    setApprovingId(approvalUuid);
    setError(null);
    try {
      await approveEddyDraft(approvalUuid, version);
      await refresh();
    } catch (err: unknown) {
      const resp = (err as { response?: { status?: number; data?: { error?: string } } })?.response;
      setError(resp?.status === 409 ? resp.data?.error || 'Approval changed in another session.' : 'Could not approve draft.');
    } finally {
      setApprovingId(null);
    }
  };

  const openTasks = shiftTasks.filter((t) => !t.done).slice(0, 4);
  const openWaiting = waitingOn.filter((w) => !w.done).slice(0, 4);
  const cap = rail?.capacity ?? {};

  return (
    <aside
      aria-label="Live operational context"
      className="hidden w-80 shrink-0 flex-col gap-3 overflow-y-auto border-l border-healthcare-border bg-healthcare-background p-3 lg:flex dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
    >
      {/* Rail Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            Live Context Rail
          </h3>
          <p className="text-[11px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            {rail?.generated_at ? `Updated ${new Date(rail.generated_at).toLocaleTimeString()}` : 'Loading snapshot…'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Refresh live context"
          className="inline-flex items-center gap-1 rounded border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs text-healthcare-text-secondary hover:bg-healthcare-surface-hover disabled:opacity-50 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-secondary-dark"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <p className="rounded border border-healthcare-warning/40 px-2 py-1 text-xs text-healthcare-warning dark:text-healthcare-warning-dark">
          ▲ {error}
        </p>
      )}

      {/* Source Provenance */}
      {rail && rail.sources.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {rail.sources.map((src, idx) => {
            const cls =
              src.status === 'live'
                ? 'border-healthcare-success/40 text-healthcare-success dark:text-healthcare-success-dark'
                : src.status === 'unavailable'
                  ? 'border-healthcare-critical/40 text-healthcare-critical dark:text-healthcare-critical-dark'
                  : 'border-healthcare-warning/40 text-healthcare-warning dark:text-healthcare-warning-dark';
            const glyph = src.status === 'live' ? '●' : src.status === 'unavailable' ? '■' : '▲';
            return (
              <span key={`${src.label}-${idx}`} className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] tabular-nums ${cls}`}>
                <span aria-hidden="true">{glyph}</span>
                <span>{src.label}{src.detail ? ` · ${src.detail}` : ''}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Capacity Pulse */}
      <section className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          House Capacity Pulse
        </h4>
        <div className="grid grid-cols-2 gap-1.5 tabular-nums">
          <div className="rounded border border-healthcare-border bg-healthcare-background p-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
            <p className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {displayNum(cap['net_beds'])}
            </p>
            <p className="text-[11px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Net Beds</p>
          </div>
          <div className="rounded border border-healthcare-border bg-healthcare-background p-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
            <p className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {displayNum(cap['ed_boarders'])}
            </p>
            <p className="text-[11px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">ED Boarders</p>
          </div>
          <div className="rounded border border-healthcare-border bg-healthcare-background p-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
            <p className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {displayNum(cap['blocked_beds'])}
            </p>
            <p className="text-[11px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Blocked Beds</p>
          </div>
          <div className="rounded border border-healthcare-border bg-healthcare-background p-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
            <p className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {cap['risk_score'] !== undefined && cap['risk_score'] !== null ? `${cap['risk_score']}/100` : '—'}
            </p>
            <p className="text-[11px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Risk Score</p>
          </div>
        </div>
      </section>

      {/* Pending Approvals */}
      <section className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <div className="mb-1.5 flex items-center justify-between">
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Pending Approvals
          </h4>
          <span className="rounded border border-healthcare-border px-1.5 py-0.5 text-[10px] tabular-nums text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
            {rail?.pending_approvals.length ?? 0}
          </span>
        </div>
        {!rail || rail.pending_approvals.length === 0 ? (
          <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            No pending Eddy drafts.
          </p>
        ) : (
          <div className="space-y-1.5">
            {rail.pending_approvals.map((item) => (
              <div
                key={item.approval_uuid}
                className="rounded border border-healthcare-border bg-healthcare-background p-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  <span>{item.tier} · {item.risk}</span>
                  <span className="font-mono">v{item.version}</span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {item.title}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={approvingId === item.approval_uuid}
                    onClick={() => void handleQuickApprove(item.approval_uuid, item.version)}
                    className="rounded bg-healthcare-primary px-2 py-0.5 text-[11px] font-medium text-white hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark"
                  >
                    {approvingId === item.approval_uuid ? 'Approving…' : 'Approve'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shift Tasks & Waiting-On */}
      <section className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <div className="mb-1.5 flex items-center justify-between">
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Shift Tasks &amp; Waiting On
          </h4>
          <span className="rounded border border-healthcare-border px-1.5 py-0.5 text-[10px] tabular-nums text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
            {openTasks.length + openWaiting.length}
          </span>
        </div>
        {openTasks.length === 0 && openWaiting.length === 0 ? (
          <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            No open shift tasks or dependencies.
          </p>
        ) : (
          <div className="space-y-1 text-xs">
            {openTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleShiftTask(t.id)}
                className="block w-full truncate text-left text-healthcare-text-primary hover:underline dark:text-healthcare-text-primary-dark"
              >
                ○ {t.unit ? `[${t.unit}] ` : ''}{t.title}
              </button>
            ))}
            {openWaiting.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => toggleWaitingOn(w.id)}
                className="block w-full truncate text-left text-healthcare-text-secondary hover:underline dark:text-healthcare-text-secondary-dark"
              >
                ⏳ <strong>{w.team}:</strong> {w.item}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Active Timers */}
      {timers.length > 0 && (
        <section className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
          <h4 className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            <Clock className="h-3 w-3" />
            <span>Active Timers</span>
          </h4>
          <div className="space-y-1 text-xs">
            {timers.map((tm) => (
              <div key={tm.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {tm.label} · <span className="font-mono tabular-nums">{tm.endsAt <= nowTick ? 'Done' : formatCountdown(tm.endsAt, nowTick)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => cancelTimer(tm.id)}
                  className="text-[11px] text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 1-Click Shift Triggers */}
      <section className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Quick Shift Actions
        </h4>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onRunPrompt('/brief')}
            className="rounded border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          >
            Shift Brief
          </button>
          <button
            type="button"
            onClick={onRunHuddlePrep}
            className="rounded border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          >
            Huddle Prep
          </button>
          <button
            type="button"
            onClick={() => onRunPrompt('/barriers')}
            className="rounded border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          >
            Barrier Sweep
          </button>
          <button
            type="button"
            onClick={() => onRunPrompt('/draft shift_handoff')}
            className="rounded border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          >
            Handoff Wrap
          </button>
        </div>
      </section>
    </aside>
  );
}
