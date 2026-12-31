import { useEffect, useState } from 'react';
import { Check, Clock, Play, Trash2 } from 'lucide-react';
import { EDDY_SHIFT_PLAYBOOKS, type EddyPlaybook } from '@/features/eddy/eddyPlaybooks';
import { useEddyStore } from '@/stores/eddyStore';

interface EddyOpsToolsTabProps {
  onRunPlaybook?: (playbook: EddyPlaybook) => void;
}

function formatCountdown(endsAt: number, now: number): string {
  const rem = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const h = Math.floor(rem / 3600);
  const m = Math.floor((rem % 3600) / 60);
  const s = rem % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function EddyOpsToolsTab({ onRunPlaybook }: EddyOpsToolsTabProps = {}) {
  const shiftTasks = useEddyStore((s) => s.shiftTasks);
  const waitingOn = useEddyStore((s) => s.waitingOn);
  const timers = useEddyStore((s) => s.timers);
  const addShiftTask = useEddyStore((s) => s.addShiftTask);
  const toggleShiftTask = useEddyStore((s) => s.toggleShiftTask);
  const deleteShiftTask = useEddyStore((s) => s.deleteShiftTask);
  const addWaitingOn = useEddyStore((s) => s.addWaitingOn);
  const toggleWaitingOn = useEddyStore((s) => s.toggleWaitingOn);
  const deleteWaitingOn = useEddyStore((s) => s.deleteWaitingOn);
  const cancelTimer = useEddyStore((s) => s.cancelTimer);

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [confirmPlaybookId, setConfirmPlaybookId] = useState<string | null>(null);

  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timers.length]);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskUnit, setTaskUnit] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [waitTeam, setWaitTeam] = useState('');
  const [waitItem, setWaitItem] = useState('');

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addShiftTask(taskTitle, taskPriority, taskUnit);
    setTaskTitle('');
    setTaskUnit('');
    setTaskPriority('normal');
  };

  const handleAddWait = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitTeam.trim() || !waitItem.trim()) return;
    addWaitingOn(waitTeam, waitItem);
    setWaitTeam('');
    setWaitItem('');
  };

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
      <p className="rounded border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-secondary-dark">
        Shift scratchpad (unit/team scope only — do not enter patient names, MRNs, or PHI).
      </p>

      {timers.length > 0 && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            <Clock className="h-3.5 w-3.5" />
            <span>Active Shift Timers ({timers.length})</span>
          </h3>
          <div className="space-y-1.5">
            {timers.map((tm) => (
              <div
                key={tm.id}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <span className="truncate text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  <strong>{tm.label}</strong> ·{' '}
                  <span className="font-mono tabular-nums">
                    {tm.endsAt <= nowTick ? 'Done' : formatCountdown(tm.endsAt, nowTick)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => cancelTimer(tm.id)}
                  aria-label={`Cancel timer ${tm.label}`}
                  className="text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Shift Follow-Up Tasks ({shiftTasks.filter((t) => !t.done).length} open)
        </h3>
        <form onSubmit={handleAddTask} className="space-y-1.5">
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Add shift follow-up (e.g. Confirm 3W discharge readiness)…"
            aria-label="New shift task"
            className="w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs text-healthcare-text-primary placeholder:text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
          />
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={taskUnit}
              onChange={(e) => setTaskUnit(e.target.value)}
              placeholder="Unit (e.g. 3W)"
              aria-label="Task unit"
              className="w-24 rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as 'low' | 'normal' | 'high')}
              aria-label="Task priority"
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
            <button
              type="submit"
              className="ml-auto rounded-md bg-healthcare-primary px-3 py-1 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover dark:bg-healthcare-primary-dark"
            >
              Add
            </button>
          </div>
        </form>

        <div className="space-y-1.5">
          {shiftTasks.length === 0 ? (
            <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              No shift tasks yet.
            </p>
          ) : (
            shiftTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <button
                  type="button"
                  onClick={() => toggleShiftTask(t.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      t.done
                        ? 'border-healthcare-success text-healthcare-success dark:text-healthcare-success-dark'
                        : 'border-healthcare-border dark:border-healthcare-border-dark'
                    }`}
                  >
                    {t.done && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className={`truncate text-xs ${
                      t.done
                        ? 'line-through text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                        : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                    }`}
                  >
                    {t.unit ? `[${t.unit}] ` : ''}
                    {t.title}
                  </span>
                </button>
                {t.priority === 'high' && (
                  <span className="rounded border border-healthcare-warning/40 px-1.5 py-0.5 text-xs text-healthcare-warning dark:text-healthcare-warning-dark">
                    High
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => deleteShiftTask(t.id)}
                  aria-label={`Delete task ${t.title}`}
                  className="text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="space-y-2 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Waiting On Dependencies ({waitingOn.filter((w) => !w.done).length} open)
        </h3>
        <form onSubmit={handleAddWait} className="space-y-1.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={waitTeam}
              onChange={(e) => setWaitTeam(e.target.value)}
              placeholder="Team (e.g. EVS, Radiology)"
              aria-label="Waiting on team"
              className="w-36 rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            />
            <input
              type="text"
              value={waitItem}
              onChange={(e) => setWaitItem(e.target.value)}
              placeholder="Dependency (e.g. 2 CT reads holding 3W)"
              aria-label="Waiting on dependency"
              className="flex-1 rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            >
              Track dependency
            </button>
          </div>
        </form>

        <div className="space-y-1.5">
          {waitingOn.length === 0 ? (
            <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              No Waiting-On dependencies tracked.
            </p>
          ) : (
            waitingOn.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <button
                  type="button"
                  onClick={() => toggleWaitingOn(w.id)}
                  className="min-w-0 flex-1 text-left text-xs"
                >
                  <span className={w.done ? 'line-through text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}>
                    <strong>{w.team}:</strong> {w.item}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteWaitingOn(w.id)}
                  aria-label={`Delete waiting on ${w.team}`}
                  className="text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="space-y-2 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Shift Playbooks (Confirmation-Gated)
        </h3>
        <div className="space-y-2">
          {EDDY_SHIFT_PLAYBOOKS.map((pb) => {
            const confirming = confirmPlaybookId === pb.id;
            return (
              <div
                key={pb.id}
                className="rounded-lg border border-healthcare-border bg-healthcare-surface p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      {pb.name}
                    </p>
                    <p className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {pb.summary}
                    </p>
                  </div>
                  {!confirming && onRunPlaybook && (
                    <button
                      type="button"
                      onClick={() => setConfirmPlaybookId(pb.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-healthcare-border px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark"
                    >
                      <Play className="h-3 w-3" />
                      <span>Run</span>
                    </button>
                  )}
                </div>
                {confirming && onRunPlaybook && (
                  <div className="mt-2 space-y-1.5 border-t border-healthcare-border pt-2 dark:border-healthcare-border-dark">
                    <p className="text-xs font-medium text-healthcare-warning dark:text-healthcare-warning-dark">
                      ▲ Confirm playbook steps (read-only + local shift helpers; no domain writes):
                    </p>
                    <ul className="list-disc pl-4 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {pb.steps.map((st, idx) => (
                        <li key={idx}>{st.label}</li>
                      ))}
                    </ul>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmPlaybookId(null);
                          onRunPlaybook(pb);
                        }}
                        className="rounded bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover dark:bg-healthcare-primary-dark"
                      >
                        Confirm &amp; Run
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPlaybookId(null)}
                        className="rounded border border-healthcare-border px-2.5 py-1 text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
