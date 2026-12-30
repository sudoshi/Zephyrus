import { Check, X } from 'lucide-react';
import { Surface } from '@/Components/ui/Surface';
import type { RankedRecommendations } from '@/schemas/rtdc';

type Rec = RankedRecommendations['recommendations'][number];

interface RecommendationCardProps {
  rec: Rec;
  isTop: boolean;
  runnerUpDelta: number | null;
  onAccept: (bedId: number) => void;
  busy?: boolean;
}

// The optimizer names its scoring terms for engineers; staff read these.
const TERM_LABEL: Record<string, string> = {
  unit_type_match: 'Right unit type',
  acuity_headroom: 'Nursing capacity for this acuity',
  occupancy_balance: 'Unit has room',
  isolation_fragmentation: 'Keeps isolation rooms free',
};

export function termLabel(term: string): string {
  return TERM_LABEL[term] ?? term.replace(/_/g, ' ');
}

export function RecommendationCard({ rec, isTop, runnerUpDelta, onAccept, busy = false }: RecommendationCardProps) {
  const lead =
    isTop && runnerUpDelta !== null
      ? runnerUpDelta > 0
        ? `${runnerUpDelta} points ahead of the next bed`
        : 'Tied with the next bed'
      : null;

  return (
    <Surface elevation={isTop ? 'raised' : 'flat'} className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {isTop && (
            <p className="text-xs font-semibold uppercase tracking-wide text-healthcare-primary dark:text-healthcare-primary-dark">
              Best fit
            </p>
          )}
          <p className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            <span className="font-mono text-xl font-semibold tabular-nums">{rec.bed_label}</span>
            <span className="ml-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{rec.unit_name}</span>
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Fit score {rec.score}
            {lead !== null ? ` · ${lead}` : ''}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => onAccept(rec.bed_id)}
          aria-label={`Assign bed ${rec.bed_label}`}
          className={
            isTop
              ? 'inline-flex h-9 items-center rounded-md bg-healthcare-primary px-4 text-sm font-semibold text-healthcare-on-fill shadow-raised-sm hover:bg-healthcare-primary-hover disabled:opacity-60 dark:bg-healthcare-primary-dark dark:text-healthcare-on-fill-dark dark:hover:bg-healthcare-primary-hover-dark'
              : 'inline-flex h-9 items-center rounded-md border border-healthcare-border-control bg-healthcare-surface px-4 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-60 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark'
          }
        >
          Assign this bed
        </button>
      </div>

      {rec.chips.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {rec.chips.map((chip) => (
            <li
              key={chip.label}
              className={`inline-flex items-center gap-1 text-xs ${
                chip.ok
                  ? 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                  : 'font-semibold text-healthcare-critical dark:text-healthcare-critical-dark'
              }`}
            >
              {chip.ok ? <Check className="size-3.5" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
              <span className="sr-only">{chip.ok ? 'Met: ' : 'Not met: '}</span>
              {chip.label}
            </li>
          ))}
        </ul>
      )}

      {rec.breakdown.length > 0 && (
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          {rec.breakdown.map((part) => (
            <div key={part.term} className="flex gap-1">
              <dt>{termLabel(part.term)}</dt>
              <dd className="tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {part.value > 0 ? `+${part.value}` : part.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Surface>
  );
}
