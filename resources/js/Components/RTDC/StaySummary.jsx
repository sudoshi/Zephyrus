import React from 'react';

const DAY_MS = 24 * 60 * 60 * 1000;
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const shortDate = (value) => new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' });

/** Length of stay so far against the expected stay, and what that expectation rests on. */
const StaySummary = ({ admitDate, dischargePlan }) => {
  if (!admitDate) return <span className={MUTED}>Admission time not recorded</span>;

  const admitted = new Date(admitDate).getTime();
  const day = Math.max(1, Math.floor((Date.now() - admitted) / DAY_MS) + 1);
  if (!dischargePlan) {
    return <span className="tabular-nums">Day {day}, admitted {shortDate(admitDate)}</span>;
  }

  const discharge = dischargePlan.estimatedDischargeDate;
  const expected = Math.max(1, Math.ceil((new Date(discharge).getTime() - admitted) / DAY_MS));
  const overdue = day > expected;
  const summary = `Day ${day} of ${expected} expected`;

  return (
    <div className="space-y-1.5">
      <div className="font-medium tabular-nums">{summary}</div>
      <div
        role="progressbar"
        aria-label="Stay against expected length"
        aria-valuemin={0}
        aria-valuemax={expected}
        aria-valuenow={Math.min(day, expected)}
        aria-valuetext={summary}
        className="h-1.5 w-full overflow-hidden rounded-full bg-healthcare-background dark:bg-healthcare-background-dark"
      >
        <div
          className={`h-full rounded-full ${overdue ? 'bg-healthcare-warning dark:bg-healthcare-warning-dark' : 'bg-healthcare-info dark:bg-healthcare-info-dark'}`}
          style={{ width: `${Math.min(100, (day / expected) * 100)}%` }}
        />
      </div>
      <div className={`text-xs ${MUTED}`}>
        Admitted {shortDate(admitDate)} · {overdue ? 'was expected out' : 'expected out'} {shortDate(discharge)}
        {dischargePlan.basis === 'typical stay' ? ' (from typical stay)' : ''}
      </div>
    </div>
  );
};

export default StaySummary;
