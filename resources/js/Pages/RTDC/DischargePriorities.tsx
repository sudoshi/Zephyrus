import { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { Surface } from '@/Components/ui/Surface';
import { EncounterFilterNotice } from '@/Components/Operations/EncounterFilterNotice';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { ReadinessVector, type ReadinessAxisContract } from '@/Components/Ancillary';

type Tier = 1 | 2 | 3 | 4;

interface DischargePatient {
  id: number;
  label: string;
  hospital: string;
  unit: string;
  service: string;
  los: number | null;
  expectedLos: number | null;
  unitCapacity: string | null;
  improvement: string;
  risk: string;
  priority: number;
  readiness?: ReadinessAxisContract[];
  transport?: { status: string; href: string } | null;
  staffingHref?: string | null;
}

interface DischargePrioritiesProps {
  priority1?: DischargePatient[];
  priority2?: DischargePatient[];
  priority3?: DischargePatient[];
  priority4?: DischargePatient[];
  totals?: Record<number, number>;
  encounterId?: number | null;
  hospitals?: string[];
  services?: string[];
  units?: string[];
}

type BoardProps = Required<Pick<DischargePrioritiesProps, 'priority1' | 'priority2' | 'priority3' | 'priority4' | 'totals' | 'hospitals' | 'services' | 'units'>> &
  Pick<DischargePrioritiesProps, 'encounterId'>;

const PAGE_HEADING = {
  title: 'Discharge Priorities',
  subtitle: 'Ranking estimated from length of stay, open barriers and acuity. It is not a clinical assessment.',
};

const TIERS: { tier: Tier; meaning: string }[] = [
  { tier: 1, meaning: 'Unit at 90% or above, patient past expected stay' },
  { tier: 2, meaning: 'Unit below 90%, patient well past expected stay' },
  { tier: 3, meaning: 'Unit approaching or above 80%' },
  { tier: 4, meaning: 'Review again after 2 pm' },
];

// The server's Rapid / Steady / Slow compares length of stay with the expected
// stay and counts open barriers; it does not observe the patient improving.
const READINESS_LABEL: Record<string, string> = {
  Rapid: 'Well past expected stay',
  Steady: 'Past expected stay',
  Slow: 'Not yet ready',
};

const OWNER_LINK = 'text-healthcare-primary underline underline-offset-2 dark:text-healthcare-primary-dark';
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const STRONG = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const SELECT =
  'h-9 rounded-md border border-healthcare-border-control bg-healthcare-well px-3 text-sm text-healthcare-text-primary shadow-inset dark:border-healthcare-border-control-dark dark:bg-healthcare-well-dark dark:text-healthcare-text-primary-dark';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

function stayText(patient: DischargePatient): string {
  if (patient.los === null || patient.los === undefined) return 'Length of stay not recorded';
  if (patient.expectedLos === null || patient.expectedLos === undefined) return `Day ${patient.los} · expected stay not recorded`;
  const over = patient.los - patient.expectedLos;
  return over > 0
    ? `Day ${patient.los} of ${patient.expectedLos} expected · ${days(over)} over`
    : `Day ${patient.los} of ${patient.expectedLos} expected`;
}

/**
 * Only an axis that does not apply to the patient is folded into one line.
 * "Unknown" stays a card: it means the source feed is stale or unresolved,
 * which is something to act on, not an absence of data.
 */
const isReported = (axis: ReadinessAxisContract) => axis.status !== 'not_applicable';

function PatientRow({ patient }: { patient: DischargePatient }) {
  const axes = patient.readiness ?? [];
  const reported = axes.filter(isReported);
  const silent = axes.filter((axis) => !isReported(axis));

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="grid grid-cols-1 gap-x-4 gap-y-1 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.5fr)]">
        <div className="min-w-0">
          <h3 className={`text-sm font-semibold ${STRONG}`}>{patient.label}</h3>
          <p className={`text-xs ${MUTED}`}>{patient.service} · {patient.unit}</p>
        </div>
        <div className="min-w-0">
          <p className={`text-sm tabular-nums ${STRONG}`}>{stayText(patient)}</p>
          <p className={`text-xs ${MUTED}`}>{READINESS_LABEL[patient.improvement] ?? 'Readiness not estimated'}</p>
        </div>
        <div className="min-w-0">
          <p className={`text-sm tabular-nums ${STRONG}`}>Unit capacity: {patient.unitCapacity ?? 'Not recorded'}</p>
          <p className={`text-xs ${patient.risk === 'High' ? 'font-semibold text-healthcare-critical dark:text-healthcare-critical-dark' : MUTED}`}>
            {patient.risk} discharge risk
          </p>
        </div>
      </div>
      {reported.length > 0 && (
        <div className="mt-2">
          <ReadinessVector axes={reported} variant="expanded" onDrill={(href) => router.visit(href)} />
        </div>
      )}
      <div className={`mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs ${MUTED}`}>
        {silent.length > 0 && <span>Not applicable: {silent.map((axis) => axis.label).join(', ')}</span>}
        {patient.transport ? (
          <Link href={patient.transport.href} className={OWNER_LINK}>
            Discharge transport: {patient.transport.status.replaceAll('_', ' ')}
          </Link>
        ) : null}
        {patient.staffingHref ? <Link href={patient.staffingHref} className={OWNER_LINK}>{patient.unit} staffing</Link> : null}
      </div>
    </li>
  );
}

function DischargeBoard(payload: BoardProps) {
  const [hospital, setHospital] = useState('all');
  const [service, setService] = useState('all');
  const [unit, setUnit] = useState('all');

  const byTier = useMemo(() => {
    const keep = (patients: DischargePatient[]) =>
      patients.filter((p) => (hospital === 'all' || p.hospital === hospital) && (service === 'all' || p.service === service) && (unit === 'all' || p.unit === unit));
    return { 1: keep(payload.priority1), 2: keep(payload.priority2), 3: keep(payload.priority3), 4: keep(payload.priority4) } as Record<Tier, DischargePatient[]>;
  }, [payload.priority1, payload.priority2, payload.priority3, payload.priority4, hospital, service, unit]);

  // Open on the most urgent tier that has anyone in it.
  const firstWithPatients = TIERS.find(({ tier }) => (payload.totals[tier] ?? 0) > 0)?.tier ?? 1;
  const [chosen, setChosen] = useState<Tier | null>(null);
  const active = chosen ?? firstWithPatients;
  const patients = byTier[active];
  const total = payload.totals[active] ?? 0;

  const filters: { label: string; value: string; set: (v: string) => void; options: string[] }[] = [
    { label: 'Hospital', value: hospital, set: setHospital, options: payload.hospitals },
    { label: 'Service', value: service, set: setService, options: payload.services },
    { label: 'Unit', value: unit, set: setUnit, options: payload.units },
  ];

  return (
    <RTDCPageLayout {...PAGE_HEADING}>
      <div className="flex flex-col gap-3">
        <EncounterFilterNotice
          encounterId={payload.encounterId}
          found={TIERS.some(({ tier }) => byTier[tier].length > 0 || (payload[`priority${tier}`] ?? []).length > 0)}
          missing="the active inpatient list"
          allHref="/rtdc/predictions/discharge"
        />
        <div className="flex flex-wrap gap-3">
          {filters.map((f) => (
            <label key={f.label} className={`flex items-center gap-2 text-sm font-medium ${STRONG}`}>
              <span>{f.label}</span>
              <select aria-label={f.label} value={f.value} onChange={(e) => f.set(e.target.value)} className={SELECT}>
                <option value="all">All {f.label.toLowerCase()}s</option>
                {f.options.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ))}
        </div>

        <div role="group" aria-label="Priority tier" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {TIERS.map(({ tier, meaning }) => {
            const on = tier === active;
            return (
              <button
                key={tier}
                type="button"
                aria-pressed={on}
                onClick={() => setChosen(tier)}
                className={`rounded-md border p-3 text-left ${
                  on
                    ? 'border-healthcare-primary bg-healthcare-hover shadow-inset dark:border-healthcare-primary-dark dark:bg-healthcare-hover-dark'
                    : 'border-healthcare-border-control bg-healthcare-surface shadow-raised-sm hover:bg-healthcare-hover dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:hover:bg-healthcare-hover-dark'
                }`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`text-sm font-semibold ${STRONG}`}>Priority {tier}</span>
                  <span className={`text-sm tabular-nums ${STRONG}`}>{payload.totals[tier] ?? 0}</span>
                </span>
                <span className={`mt-0.5 block text-xs ${MUTED}`}>{meaning}</span>
              </button>
            );
          })}
        </div>

        <Surface className="p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className={`text-base font-semibold ${STRONG}`}>Priority {active}</h2>
            <p className={`text-xs tabular-nums ${MUTED}`}>
              {patients.length} of {total} patients
            </p>
          </div>
          {patients.length === 0 ? (
            <p className={`mt-2 text-sm ${MUTED}`}>{total > 0 ? 'No listed patient matches these filters.' : 'No patients in this tier.'}</p>
          ) : (
            <ul className="mt-3 divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              {patients.map((patient) => <PatientRow key={patient.id} patient={patient} />)}
            </ul>
          )}
        </Surface>
      </div>
    </RTDCPageLayout>
  );
}

export default function DischargePriorities(props: DischargePrioritiesProps) {
  if (!Array.isArray(props.priority1)) {
    return (
      <RTDCPageLayout {...PAGE_HEADING}>
        <OperationalDataError title="Discharge priorities unavailable" onRetry={() => router.reload()} />
      </RTDCPageLayout>
    );
  }
  return (
    <DischargeBoard
      priority1={props.priority1}
      priority2={props.priority2 ?? []}
      priority3={props.priority3 ?? []}
      priority4={props.priority4 ?? []}
      totals={props.totals ?? {}}
      hospitals={props.hospitals ?? []}
      services={props.services ?? []}
      units={props.units ?? []}
      encounterId={props.encounterId}
    />
  );
}
