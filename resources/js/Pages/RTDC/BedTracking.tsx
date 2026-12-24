import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { StudyLink } from '@/Components/Common/StudyLink';
import { Section, MetricGrid, UnitHeatStrip, metric } from '@/Components/system';
import type { KpiMetric, MetricInput, StatusLevel, UnitCensus } from '@/Components/system';

type BedMetrics = Record<string, number | null>;

interface BedTrackingProps {
  /** Values keyed by metric key (from BedTrackingService); null = not recorded. */
  bedMetrics?: BedMetrics;
  unitCensus?: UnitCensus[];
}

/** Same cut-offs BedTrackingService applies to each unit. */
function occupancyStatus(pct: number): StatusLevel {
  if (pct >= 92) return 'critical';
  return pct >= 85 ? 'warning' : 'success';
}

const watchAboveZero = (value: number): StatusLevel => (value > 0 ? 'warning' : 'neutral');

function tile(live: BedMetrics | undefined, status: (value: number) => StatusLevel, input: Omit<MetricInput, 'value'>): KpiMetric {
  const value = live?.[input.key] ?? null;
  // An unknown value drops its unit too, so no gauge is drawn at 0%.
  if (value === null) return metric({ ...input, unit: undefined, target: null, value: 0, display: '—', caption: 'Not recorded' });
  return metric({ ...input, value, status: status(value) });
}

const neutral = (): StatusLevel => 'neutral';

const capacityTiles = (live?: BedMetrics): KpiMetric[] => [
  tile(live, neutral, { key: 'total-beds', label: 'Total beds',
    definition: 'Beds on record across all active units.', drillHref: '/rtdc/analytics/utilization' }),
  tile(live, neutral, { key: 'occupied', label: 'Occupied', definition: 'Beds with a current inpatient.' }),
  tile(live, neutral, { key: 'available', label: 'Available now', definition: 'Clean, immediately assignable beds.' }),
  tile(live, occupancyStatus, { key: 'occupancy', label: 'Occupancy', unit: '%', target: 85, goodWhenDown: true,
    definition: 'Occupied ÷ total beds. The headline capacity number; 85% and above strains flow.' }),
  tile(live, neutral, { key: 'turnover', label: 'In turnover', definition: 'Beds marked dirty between patients.' }),
  tile(live, watchAboveZero, { key: 'blocked', label: 'Blocked',
    definition: 'Beds unavailable for staffing, isolation, or maintenance reasons, from the latest census.' }),
];

const flowTiles = (live?: BedMetrics): KpiMetric[] => [
  tile(live, neutral, { key: 'pend-admit', label: 'Pending admissions',
    definition: 'Bed requests still waiting for an assignment.', drillHref: '/rtdc/bed-placement' }),
  tile(live, neutral, { key: 'pend-discharge', label: 'Pending discharges',
    definition: 'Active patients with an expected discharge date of tomorrow or earlier.' }),
  tile(live, neutral, { key: 'pend-transfer', label: 'Pending transfers',
    definition: 'Transfer requests still waiting for a destination bed.' }),
  tile(live, watchAboveZero, { key: 'ed-boarding', label: 'ED boarding',
    definition: 'Admitted ED patients with no inpatient bed assigned yet.', drillHref: '/dashboard?drill=ed' }),
  tile(live, (value) => (value < 0 ? 'warning' : 'neutral'), { key: 'net-position', label: 'Net bed position',
    display: signed(live?.['net-position'] ?? null),
    definition: 'Discharges expected by tomorrow minus pending admissions.', drillHref: '/rtdc/predictions/demand' }),
];

function signed(value: number | null): string | undefined {
  return value === null ? undefined : `${value > 0 ? '+' : ''}${value.toLocaleString('en-US')}`;
}

export default function BedTracking({ bedMetrics, unitCensus }: BedTrackingProps) {
  const units = unitCensus ?? [];
  const totalBeds = bedMetrics?.['total-beds'] ?? null;
  const occupiedBeds = bedMetrics?.occupied ?? null;
  const openBeds = units.reduce((n, u) => n + u.available, 0);

  return (
    <RTDCPageLayout
      title="Bed Tracking"
      subtitle="Real-time bed status and capacity management"
      headerContent={<StudyLink href="/rtdc/analytics/trends" label="View trends" />}
    >
      <div className="flex flex-col gap-5">
        <Section
          title="Capacity"
          icon="heroicons:building-office-2"
          summary={totalBeds === null
            ? 'No bed census recorded'
            : `${occupiedBeds}/${totalBeds} occupied · ${openBeds} open across ${units.length} ${units.length === 1 ? 'unit' : 'units'}`}
          drillHref="/rtdc/analytics/utilization"
          drillLabel="Utilization"
        >
          <MetricGrid metrics={capacityTiles(bedMetrics)} />
        </Section>

        <Section
          title="Pending flow"
          icon="heroicons:arrows-right-left"
          summary="Admissions, discharges & transfers in motion"
          drillHref="/rtdc/bed-placement"
          drillLabel="Bed placement"
        >
          <MetricGrid metrics={flowTiles(bedMetrics)} />
        </Section>

        <Section
          title="Census by unit"
          icon="heroicons:squares-2x2"
          summary="Occupancy and open beds per unit"
          drillHref="/rtdc/analytics/resources"
          drillLabel="Resources"
        >
          <UnitHeatStrip units={units} />
        </Section>
      </div>
    </RTDCPageLayout>
  );
}
