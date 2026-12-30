import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { useBedMeeting, useLiveCensus } from '@/features/rtdc/hooks';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { usePage } from '@inertiajs/react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

const TODAY = new Date().toISOString().slice(0, 10);

interface DecantPayload {
  available: boolean;
  freeSlotsNow: number;
  freeSlots24h: number;
  freeSlots48h: number;
  edEligibleNow: number;
  stepDownEligibleNow: number;
  activeEpisodes: number;
  avoidedBedDaysMtd: number;
}

/** The home decant line (ACUM-PRD-HAH-001 §6.2) — mounted only when the
 *  Home Hospital flag is on; the huddle is byte-identical without it. */
function useHomeDecant(enabled: boolean) {
  return useQuery<DecantPayload>({
    queryKey: ['home', 'decant'],
    queryFn: async () => (await axios.get('/api/home/decant')).data,
    enabled,
    refetchInterval: 60_000,
  });
}

type MeetingUnit = { bed_need: number; capacity_now: number; demand_expected: number };

/**
 * Bed need is admissions minus (open beds + discharges counted), so the
 * discharges counted can be shown without a new field. Without this column the
 * row "3 open, 7 expected, need 0" does not add up for the reader.
 */
const expectedDischarges = (unit: MeetingUnit) => unit.demand_expected - unit.bed_need - unit.capacity_now;

/** A saved prediction holds zeros here until someone computes the bed need (Step 3). */
const isNotComputed = (unit: { bed_need: number; capacity_now: number }) => unit.bed_need === 0 && unit.capacity_now === 0;

export default function GlobalHuddle() {
  useLiveCensus();
  const { data: rollup, isLoading, isError, error, refetch } = useBedMeeting(TODAY, 'by_2pm');
  const features = (usePage().props as { features?: { home_hospital?: boolean } }).features;
  const { data: decant } = useHomeDecant(features?.home_hospital === true);

  const units = rollup?.units ?? [];
  const recorded = units.length > 0;
  // Units short of beds first; the meeting starts with them.
  const ordered = [...units].sort((a, b) => b.bed_need - a.bed_need);
  const pending = units.filter(isNotComputed).length;
  const netBedNeed = rollup?.net_bed_need ?? 0;
  const totalDeficit = rollup?.total_positive_bed_need ?? 0;

  // Only a complete roll-up can support an all-clear.
  const gap = isLoading
    ? 'Loading unit predictions'
    : isError
      ? 'Unit predictions did not load'
      : !recorded
        ? 'No unit predictions recorded for today'
        : pending > 0
          ? `${pending} of ${units.length} units not computed yet`
          : null;
  const hasValue = recorded && pending < units.length;

  const kpiMetrics = [
    metric({
      key: 'net-bed-need',
      label: 'Net Bed Need',
      value: netBedNeed,
      display: hasValue ? String(netBedNeed) : '—',
      goodWhenDown: true,
      status: hasValue && netBedNeed > 0 ? 'warning' : gap ? 'neutral' : 'success',
      caption: gap ?? (netBedNeed > 0 ? 'Short of beds by 2 pm after spare beds elsewhere are counted' : 'Open beds and expected discharges cover expected admissions'),
      definition: 'System-wide expected demand minus available capacity by 2pm.',
    }),
    metric({
      key: 'total-deficit',
      label: 'Beds short across units',
      value: totalDeficit,
      display: hasValue ? String(totalDeficit) : '—',
      goodWhenDown: true,
      status: hasValue && totalDeficit > 0 ? 'critical' : gap ? 'neutral' : 'success',
      caption: gap ?? 'Added up over the units that are short; spare beds elsewhere are not subtracted',
      definition: 'Total positive bed need summed across units running short.',
    }),
  ];

  const decantMetrics = decant?.available
    ? [
        metric({
          key: 'home-eligible',
          label: 'Home-eligible now',
          value: decant.edEligibleNow + decant.stepDownEligibleNow,
          display: `${decant.edEligibleNow + decant.stepDownEligibleNow}`,
          status: 'info',
          caption: `${decant.edEligibleNow} in the ED · ${decant.stepDownEligibleNow} step-down`,
          definition: 'Patients on the live census screening home-eligible — each enrollment relieves a physical bed.',
          drillHref: '/home/referrals',
        }),
        metric({
          key: 'home-free-slots',
          label: 'Free home slots tonight',
          value: decant.freeSlotsNow,
          status: decant.freeSlotsNow === 0 ? 'warning' : 'success',
          caption: `${decant.freeSlots24h} by tomorrow · ${decant.freeSlots48h} by 48h`,
          definition: 'Open virtual-ward slots — the decant valve on house capacity.',
          drillHref: '/home/census',
        }),
        metric({
          key: 'home-avoided',
          label: 'Avoided bed-days MTD',
          value: decant.avoidedBedDaysMtd,
          status: 'neutral',
          caption: `${decant.activeEpisodes} active home episodes`,
          definition: 'Active home episode-days this month — occupied bed-days the house did not spend.',
        }),
      ]
    : [];

  return (
    <RTDCPageLayout title="Hospital Bed Meeting" subtitle="Where the house will be short of beds by 2 pm, from each unit\u2019s huddle">
      <div className="flex flex-col gap-5">
        <Section title="System roll-up" icon="heroicons:building-office-2" summary="Net bed need and total deficit by 2pm">
          <MetricGrid metrics={kpiMetrics} />
        </Section>

        {decantMetrics.length > 0 && (
          <Section
            title="Home decant"
            icon="heroicons:home-modern"
            summary="Home-eligible census vs free virtual-ward slots — enroll these and boarding hours fall"
            drillHref="/home/referrals"
            drillLabel="Referrals"
          >
            <MetricGrid metrics={decantMetrics} />
          </Section>
        )}

        <Section title="Unit bed need" icon="heroicons:table-cells" summary="Units short of beds first">
          <Panel className="p-4">
            {isLoading ? (
              <EmptyState message="Loading roll-up…" icon="heroicons:arrow-path" />
            ) : isError ? (
              <OperationalDataError title="Unit predictions did not load" error={error} onRetry={() => void refetch()} />
            ) : recorded ? (
              <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                <caption className="sr-only">Bed need by unit, units short of beds first</caption>
                <thead>
                  <tr>
                    {['Unit', 'Open beds now', 'Expected discharges', 'Expected admissions', 'Bed need by 2 pm'].map((h, i) => (
                      <th key={h} scope="col" className={`px-3 py-2 text-xs font-semibold uppercase tracking-wide text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                  {ordered.map((u) => {
                    const cell = 'px-3 py-2 text-sm text-right tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
                    const waiting = isNotComputed(u);
                    return (
                      <tr key={u.unit_id}>
                        <th scope="row" className="px-3 py-2 text-left text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark whitespace-nowrap">{u.unit_name ?? 'Unit name not recorded'}</th>
                        <td className={cell}>{waiting ? '—' : u.capacity_now}</td>
                        <td className={cell}>{waiting ? '—' : expectedDischarges(u)}</td>
                        <td className={cell}>{u.demand_expected}</td>
                        {waiting ? (
                          <td className="px-3 py-2 text-sm text-right text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark whitespace-nowrap">Not computed</td>
                        ) : (
                          <td
                            className={`px-3 py-2 text-sm text-right tabular-nums whitespace-nowrap ${
                              u.bed_need > 0
                                ? 'font-semibold text-healthcare-critical dark:text-healthcare-critical-dark'
                                : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                            }`}
                          >
                            {u.bed_need > 0 ? `Short ${u.bed_need}` : u.bed_need < 0 ? `${-u.bed_need} spare` : 'Balanced'}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <EmptyState message="No unit predictions recorded for today" icon="heroicons:table-cells" />
            )}
          </Panel>
        </Section>
      </div>
    </RTDCPageLayout>
  );
}
