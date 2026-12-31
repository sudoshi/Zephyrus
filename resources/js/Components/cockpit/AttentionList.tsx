// "Needs action now": everything on the cockpit that is outside its band,
// ranked by the server, each with what it is, why it is listed, who owns it
// and the next step. It replaces the alert strip as the first thing read, and
// it cannot report "nothing" while a visible measure is in breach.
import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { CockpitAttentionItem, CockpitDrillDomain } from '@/types/cockpit';
import { isCockpitDrillDomain } from '@/types/cockpit';
import { Surface } from '@/Components/ui/Surface';
import { acknowledgeCockpitAlert } from '@/features/cockpit/api';
import { formatCoarseDurationSeconds } from '@/lib/duration';
import { cockpitStatusStyle } from './statusStyle';
import { ProvenanceBadge } from './ProvenanceBadge';

const DESK_LIMIT = 5;
const WALL_LIMIT = 6;

const TEXT = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const ROW_BUTTON =
  'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-healthcare-border-control bg-healthcare-surface-elevated px-3 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-50 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-elevated-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';

const DOMAIN_NAME: Record<CockpitDrillDomain, string> = {
  rtdc: 'capacity',
  ed: 'emergency',
  periop: 'perioperative',
  staffing: 'staffing',
  flow: 'flow and transport',
  quality: 'quality',
  service: 'service lines',
  financial: 'finance',
  radiology: 'radiology',
  lab: 'laboratory',
  pharmacy: 'pharmacy',
  home: 'patients at home',
  okr: 'outcomes',
};

function openFor(openedAt: string | undefined, nowMs: number): string | null {
  if (!openedAt) return null;
  const ms = Date.parse(openedAt);
  if (Number.isNaN(ms)) return null;
  const seconds = Math.max(0, Math.round((nowMs - ms) / 1000));
  return seconds < 60 ? null : `open ${formatCoarseDurationSeconds(seconds)}`;
}

function summary(items: CockpitAttentionItem[]): string {
  const critical = items.filter((item) => item.status === 'crit').length;
  const warning = items.length - critical;
  const parts = [
    critical > 0 ? `${critical} critical` : null,
    warning > 0 ? `${warning} warning` : null,
  ].filter((part): part is string => part !== null);

  return parts.join(' · ');
}

export interface AttentionListProps {
  items: CockpitAttentionItem[];
  /** Wall display: the same list, larger, with no controls. */
  wall?: boolean;
  onDrill?: (domain: CockpitDrillDomain) => void;
  /** Hands the item to Eddy to draft its catalog action (when Eddy is on). */
  onDraft?: (item: CockpitAttentionItem) => void;
  nowMs?: number;
}

export function AttentionList({ items, wall = false, onDrill, onDraft, nowMs = Date.now() }: AttentionListProps) {
  const [expanded, setExpanded] = useState(false);
  const [localAcks, setLocalAcks] = useState<Record<number, string>>({});
  const [ackFailed, setAckFailed] = useState<number | null>(null);

  const limit = wall ? WALL_LIMIT : DESK_LIMIT;
  const shown = expanded ? items : items.slice(0, limit);
  const hidden = items.length - shown.length;

  const acknowledge = (alertId: number) => {
    setAckFailed(null);
    setLocalAcks((prev) => ({ ...prev, [alertId]: 'you' }));
    acknowledgeCockpitAlert(alertId)
      .then((res) => setLocalAcks((prev) => ({ ...prev, [alertId]: res.acknowledgedBy ?? 'you' })))
      .catch(() => {
        setLocalAcks((prev) => {
          const next = { ...prev };
          delete next[alertId];
          return next;
        });
        setAckFailed(alertId);
      });
  };

  return (
    <Surface className="p-4" data-testid="cockpit-attention" aria-labelledby="cockpit-attention-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="cockpit-attention-title" className={`${wall ? 'text-xl' : 'text-lg'} font-semibold ${TEXT}`}>
          Needs action now
        </h2>
        <p className={`text-sm tabular-nums ${MUTED}`}>
          {items.length === 0 ? 'Nothing outside its band' : `${summary(items)} · most serious first`}
        </p>
      </div>

      {items.length === 0 ? (
        <p className={`mt-3 text-sm ${MUTED}`}>
          Every measure shown on this view is inside its band. Measures without a band are not judged here.
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
          {shown.map((item, index) => {
            const style = cockpitStatusStyle(item.status);
            const ackedBy = item.acknowledgedBy ?? (item.alertId !== undefined ? localAcks[item.alertId] ?? null : null);
            const age = openFor(item.openedAt, nowMs);
            const domain = isCockpitDrillDomain(item.domain) ? item.domain : null;

            return (
              <li key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_minmax(0,1fr)_minmax(8rem,12rem)]">
                <span className={`w-5 pt-0.5 text-right text-sm tabular-nums ${MUTED}`} aria-hidden="true">{index + 1}</span>

                <div className="min-w-0">
                  <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${wall ? 'text-lg' : 'text-base'} font-semibold ${TEXT}`}>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: style.color }}>
                      <span aria-hidden="true">{style.glyph}</span>
                      {style.label}
                    </span>
                    <span>{item.label}</span>
                    <span className="tabular-nums">{item.display}</span>
                    {item.provenance === 'demo' && <ProvenanceBadge />}
                  </p>
                  <p className={`mt-0.5 text-sm ${MUTED}`}>
                    {[
                      item.target !== null ? `Target ${item.target}` : 'No target recorded',
                      item.detail,
                      age,
                    ].filter((part): part is string => Boolean(part)).join(' · ')}
                  </p>
                </div>

                <p className="col-start-2 text-sm md:col-start-auto">
                  <span className={`block text-xs font-medium ${MUTED}`}>Owner</span>
                  {ackedBy !== null ? (
                    <span className={TEXT}>{ackedBy === 'you' ? 'You' : ackedBy} <span className={MUTED}>(acknowledged)</span></span>
                  ) : item.owner !== null ? (
                    <span className={TEXT}>{item.owner}</span>
                  ) : (
                    <span className={MUTED}>Not recorded</span>
                  )}
                </p>

                {!wall && (
                  <div className="col-start-2 flex flex-wrap items-center gap-2 md:col-span-2">
                    {onDrill && domain !== null && (
                      <button type="button" className={ROW_BUTTON} onClick={() => onDrill(domain)} aria-label={`Open ${DOMAIN_NAME[domain]} detail for ${item.label}`}>
                        Open {DOMAIN_NAME[domain]}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    {item.alertId !== undefined && ackedBy === null && (
                      <button
                        type="button"
                        className={ROW_BUTTON}
                        onClick={() => acknowledge(item.alertId as number)}
                        aria-label={`Acknowledge and take ownership: ${item.label}`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Acknowledge
                      </button>
                    )}
                    {onDraft && item.actionLabel && (
                      <button type="button" className={ROW_BUTTON} onClick={() => onDraft(item)} aria-label={`Draft with Eddy: ${item.actionLabel}`}>
                        Draft: {item.actionLabel}
                      </button>
                    )}
                    {ackFailed === item.alertId && (
                      <span role="alert" className="basis-full text-xs text-healthcare-critical dark:text-healthcare-critical-dark">
                        Not acknowledged. Try again.
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {hidden > 0 && !wall && (
        <button type="button" className={`${ROW_BUTTON} mt-2`} aria-expanded={false} onClick={() => setExpanded(true)}>
          Show {hidden} more
        </button>
      )}
      {expanded && !wall && items.length > limit && (
        <button type="button" className={`${ROW_BUTTON} mt-2`} aria-expanded onClick={() => setExpanded(false)}>
          Show the first {limit} only
        </button>
      )}
      {hidden > 0 && wall && (
        <p className={`mt-2 text-sm tabular-nums ${MUTED}`}>and {hidden} more at the desk</p>
      )}
    </Surface>
  );
}
