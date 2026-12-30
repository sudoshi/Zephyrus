interface ReliabilityTileProps { score: number | null }

export function ReliabilityTile({ score }: ReliabilityTileProps) {
  return (
    <div className="rounded-xl border border-healthcare-border bg-healthcare-surface p-4 shadow-raised dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="text-label">Discharge Prediction Reliability</div>
      <div className={score === null ? 'text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark' : 'text-2xl font-semibold tabular-nums'}>
        {score === null ? 'Not recorded' : `${Math.round(score * 100)}%`}
      </div>
      <div className="text-caption">How close yesterday&apos;s predicted discharges were to the actual number</div>
    </div>
  );
}
