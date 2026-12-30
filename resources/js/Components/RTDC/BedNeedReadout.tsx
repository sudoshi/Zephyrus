interface BedNeedReadoutProps {
  bedNeed: number;
  capacityNow: number;
  demandExpected: number;
}

export function BedNeedReadout({ bedNeed, capacityNow, demandExpected }: BedNeedReadoutProps) {
  const deficit = bedNeed > 0;
  const surplus = bedNeed < 0;
  const tone = deficit ? 'text-[var(--critical)]' : surplus ? 'text-[var(--success)]' : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

  return (
    <div className="rounded-xl border border-healthcare-border bg-healthcare-surface p-4 shadow-raised dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="text-label">Bed Need</div>
      <div className={`text-2xl font-semibold tabular-nums ${tone}`}>{bedNeed > 0 ? `+${bedNeed}` : bedNeed}</div>
      <div className="text-caption">
        {deficit && `Short ${bedNeed} beds`}
        {surplus && `${Math.abs(bedNeed)} beds surplus`}
        {bedNeed === 0 && 'Balanced'}
      </div>
      <div className="text-caption mt-2">
        Expected admissions {demandExpected} · Beds expected to be free {capacityNow}
      </div>
      {/* S2 safety note (spec §10): bed-need surfaces capacity vs demand for the huddle to decide;
          it never recommends a discharge. */}
      <div className="text-caption mt-2 italic">For the huddle to decide. Nothing is done automatically.</div>
    </div>
  );
}
