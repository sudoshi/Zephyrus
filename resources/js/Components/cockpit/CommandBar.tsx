// resources/js/Components/cockpit/CommandBar.tsx
//
// Cockpit grammar row 1 (spec §0.3 / §8.1, Zephyrus 2.0 P2): facility chip,
// capacity-status pill, freshness controls, LIVE badge, 1Hz clock. Earned
// urgency applies to the pill automatically — capacityStatus.status is the
// logical state ('normal' renders grey; only a real surge earns amber/coral).
import { useEffect, useState } from 'react';
import { CommandButton } from '@/Components/CommandCenter/CommandButton';
import type { CockpitSnapshotSections } from '@/types/cockpit';
import { Surface } from '@/Components/ui/Surface';
import { cockpitStatusStyle } from './statusStyle';

interface CommandBarProps {
  facility: CockpitSnapshotSections['facility'];
  capacityStatus: CockpitSnapshotSections['capacityStatus'];
  updatedLabel: string | null;
  refreshing: boolean;
  aging: boolean;
  stale: boolean;
  /** Desk-only manual refresh. Omit for a static wall presentation. */
  onRefresh?: () => void;
  /** P6 WS-5: opens the in-cockpit ActionInboxModal (governed action queue). */
  onOpenInbox?: () => void;
  /** Pending-approval count for the inbox affordance (amber only when > 0). */
  inboxCount?: number;
}

function LiveBadge({ aging, stale }: { aging: boolean; stale: boolean }) {
  // Rationed teal: the LIVE dot is a confirmed-good system-status slot; it
  // downgrades to amber the moment freshness is merely suspect.
  const style = stale
    ? cockpitStatusStyle('warn')
    : aging
      ? cockpitStatusStyle('watch')
      : cockpitStatusStyle('ok');
  const text = stale ? 'STALE' : aging ? 'AGING' : 'LIVE';

  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Data feed: ${text.toLowerCase()}`}>
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${stale || aging ? '' : 'motion-safe:animate-pulse'}`}
        style={{ background: style.color }}
      />
      <span className="text-xs font-semibold tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        {text}
      </span>
    </span>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="flex flex-col items-end leading-none">
      <span className="text-lg font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
        {now.toLocaleTimeString([], { hour12: false })}
      </span>
      <span className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
      </span>
    </span>
  );
}

export function CommandBar({
  facility,
  capacityStatus,
  updatedLabel,
  refreshing,
  aging,
  stale,
  onRefresh,
  onOpenInbox,
  inboxCount,
}: CommandBarProps) {
  const pill = cockpitStatusStyle(capacityStatus.status);
  const facilitySub = [
    facility.licensedBeds != null ? `${facility.licensedBeds} licensed beds` : null,
    facility.level,
  ].filter(Boolean).join(' · ');

  return (
    <Surface className="z-facility flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" data-testid="cockpit-command-bar">
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="break-words text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          {facility.name}
        </span>
        {facilitySub && (
          <span className="break-words text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            {facilitySub}
          </span>
        )}
      </span>

      <span
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-healthcare-border dark:border-healthcare-border-dark px-2.5 py-1"
        data-testid="capacity-status-pill"
      >
        <span role="img" aria-label={pill.label} className="text-xs leading-none" style={{ color: pill.color }}>
          {pill.glyph}
        </span>
        <span className="min-w-0 break-words text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          {capacityStatus.level}
        </span>
      </span>

      <div className="z-feed ml-auto flex max-w-full flex-wrap items-center gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-col gap-0.5">
            {updatedLabel === null ? (
              <span className="text-xs font-semibold">Update time unknown</span>
            ) : (
              <>
                <LiveBadge aging={aging} stale={stale} />
                <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  Updated {updatedLabel}
                </span>
              </>
            )}
          </div>
          <Clock />
        </div>
        {(onOpenInbox || onRefresh) && (
          <div className="z-feed-actions flex flex-wrap items-center gap-3">
            {onOpenInbox && (
              <CommandButton
                onClick={onOpenInbox}
                data-testid="cockpit-inbox-button"
                aria-haspopup="dialog"
                aria-label={`Open action inbox${inboxCount ? ` — ${inboxCount} pending approvals` : ''}`}
              >
                Inbox
                {typeof inboxCount === 'number' && inboxCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                    <span aria-hidden="true" className="leading-none text-healthcare-warning dark:text-healthcare-warning-dark">▲</span>
                    {inboxCount}
                  </span>
                )}
              </CommandButton>
            )}
            {onRefresh && (
              <CommandButton
                onClick={onRefresh}
                disabled={refreshing}
                aria-busy={refreshing}
                aria-label="Refresh data"
                variant={refreshing ? 'inset' : 'raised'}
              >
                <span className={refreshing ? 'motion-safe:animate-spin' : ''} aria-hidden="true">⟳</span>
                {refreshing ? 'Refreshing…' : 'Refresh'}
              </CommandButton>
            )}
          </div>
        )}
      </div>
    </Surface>
  );
}
