import React from 'react';
import { formatDurationMinutes } from '@/lib/duration';
import BloodBankGate from '@/Components/Lab/BloodBankGate';
import FrozenSectionTimer from '@/Components/Lab/FrozenSectionTimer';

const Field = ({ label, children }) => (
  <div>
    <dt className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{children}</dd>
  </div>
);

const Group = ({ title, note, children }) => (
  <section className="border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
    <h4 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{title}</h4>
    {note ? <p className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{note}</p> : null}
    <div className="mt-3">{children}</div>
  </section>
);

/**
 * Case detail limited to what the case payload carries. Consent, H&P, transport,
 * recovery and vital-sign states have no source here, so they are not shown:
 * a placeholder "Verified" is indistinguishable from a real one at the bedside.
 */
function CareJourneyCard({ procedure }) {
  if (!procedure) return null;

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Field label="Procedure">{procedure.type}</Field>
        <Field label="Service">{procedure.specialty}</Field>
        <Field label="Surgeon">{procedure.provider}</Field>
        <Field label="Room">{procedure.location}</Field>
        <Field label="Scheduled start">{procedure.startTime}</Field>
        <Field label="Scheduled duration">{formatDurationMinutes(procedure.expectedDuration)}</Field>
      </dl>

      <Group title="Board state" note="Simulated. The seeded record does not capture live phase or delay.">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <Field label="Phase">{procedure.phase}</Field>
          <Field label="Status">{procedure.status}</Field>
          <Field label="Schedule">{procedure.resourceStatus}</Field>
        </dl>
      </Group>

      <Group title="Blood Bank readiness" note="Case requirement and compatibility gate">
        {procedure.bloodBankGate
          ? <BloodBankGate gate={procedure.bloodBankGate} />
          : <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Not recorded</p>}
      </Group>

      {procedure.frozenSectionTimer ? (
        <Group title="Frozen section" note="Active intraoperative interpretation timer">
          <FrozenSectionTimer timer={procedure.frozenSectionTimer} />
        </Group>
      ) : null}
    </div>
  );
}

export default CareJourneyCard;
