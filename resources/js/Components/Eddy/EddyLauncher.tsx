import { useEffect, useState } from 'react';
import { useEddyStore } from '@/stores/eddyStore';
import { EddyAvatar } from './EddyAvatar';

function soonestCountdown(timers: ReadonlyArray<{ endsAt: number }>, now: number): string | null {
  let soonest = Infinity;
  for (const t of timers) {
    if (t.endsAt > now && t.endsAt < soonest) soonest = t.endsAt;
  }
  if (!Number.isFinite(soonest)) return null;
  const rem = Math.max(0, Math.ceil((soonest - now) / 1000));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function EddyLauncher() {
  const open = useEddyStore((state) => state.open);
  const timers = useEddyStore((state) => state.timers);
  const openOpsCount = useEddyStore(
    (state) =>
      state.shiftTasks.filter((t) => !t.done).length +
      state.waitingOn.filter((w) => !w.done).length,
  );
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (timers.length === 0) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timers.length]);

  const timerPill = soonestCountdown(timers, nowTick);

  return (
    <div className="fixed bottom-4 right-4 z-[80] flex items-center gap-2 sm:bottom-5 sm:right-5">
      {timerPill && (
        <span
          aria-label={`Active shift timer ${timerPill}`}
          className="rounded-full border border-healthcare-border bg-healthcare-surface px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-healthcare-text-primary shadow-md dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
        >
          {timerPill}
        </span>
      )}
      <button
        type="button"
        onClick={open}
        aria-label="Ask Eddy"
        title="Ask Eddy (Ctrl+Shift+E)"
        className="relative flex items-center gap-2 rounded-full bg-healthcare-primary p-2 text-healthcare-on-fill dark:text-healthcare-on-fill-dark shadow-lg hover:bg-healthcare-primary-hover sm:pr-4 dark:bg-healthcare-primary-dark"
      >
        <EddyAvatar size={28} className="border-white/30" />
        {/* Icon-only on phones — the pill label eats scarce viewport width and
            overlaps board content (HFE audit RESP-01). */}
        <span className="hidden text-sm font-medium sm:inline">Ask Eddy</span>
        {openOpsCount > 0 && (
          <span
            aria-label={`${openOpsCount} open shift items`}
            className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-healthcare-warning px-1 text-xs font-semibold tabular-nums text-healthcare-on-fill dark:text-healthcare-on-fill-dark dark:bg-healthcare-warning-dark"
          >
            {openOpsCount}
          </span>
        )}
      </button>
    </div>
  );
}
