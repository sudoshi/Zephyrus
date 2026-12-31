import { useState } from 'react';
import { formatCoarseDurationSeconds } from '@/lib/duration';
import type { Barrier } from '@/schemas/rtdc';

interface BarrierBoardProps { barriers: Barrier[]; onResolve: (id: number) => void | Promise<void> }

function openFor(openedAt: string | null | undefined): string | null {
  if (!openedAt) return null;
  const started = Date.parse(openedAt);
  if (Number.isNaN(started)) return null;
  return `open ${formatCoarseDurationSeconds(Math.max(0, (Date.now() - started) / 1000))}`;
}

export function BarrierBoard({ barriers, onResolve }: BarrierBoardProps) {
  const [busy, setBusy] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);

  if (barriers.length === 0) {
    return <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">No open barriers.</div>;
  }

  const resolve = async (id: number) => {
    setBusy(id);
    setFailed(null);
    try {
      await onResolve(id);
    } catch {
      setFailed(id);
    } finally {
      setBusy(null);
    }
  };

  return (
    <ul className="flex flex-col divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
      {barriers.map((b) => {
        const age = openFor(b.opened_at);
        return (
          <li key={b.barrier_id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {b.description ?? 'No description recorded'}
              </p>
              <p className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <span className="capitalize">{b.category}</span>
                {' · '}Owner: {b.owner ?? 'Not recorded'}
                {age !== null ? ` · ${age}` : ''}
              </p>
              {failed === b.barrier_id && (
                <p role="alert" className="mt-1 text-xs font-medium text-healthcare-critical dark:text-healthcare-critical-dark">
                  This barrier was not marked resolved. Try again.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={busy === b.barrier_id}
              onClick={() => void resolve(b.barrier_id)}
              aria-label={`Mark resolved: ${b.description ?? b.category}`}
              className="inline-flex h-9 items-center rounded-md border border-healthcare-border-control bg-healthcare-surface px-3 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-60 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
            >
              Mark resolved
            </button>
          </li>
        );
      })}
    </ul>
  );
}
