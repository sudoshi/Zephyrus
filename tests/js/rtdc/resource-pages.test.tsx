import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { usePage } from '@inertiajs/react';
import ResourcePlanning from '@/Pages/RTDC/Predictions/ResourcePlanning';
import Resources from '@/Pages/RTDC/Analytics/Resources';
import Utilization from '@/Pages/RTDC/Analytics/Utilization';

vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/Dashboard/Charts/BarChart', () => ({ default: () => <div>chart</div> }));

const NO_KPIS = {
  predictedDemand: null, staffedCapacity: null, coverage: null, netGap: null, bedNeed: null,
  unitsAtRisk: null, unitsPlanned: 0, unitsWithoutStaffing: 0, recommendedRn: null,
};
const COVERED = { unitId: 1, unit: '5E', unitName: '5 East', type: 'Med/Surg', predictedDemand: 4, staffedCapacity: 6, bedNeed: 0, gap: -2, coverage: 150, recommendedRn: 0, status: 'success' };
const COVERED_KPIS = { predictedDemand: 4, staffedCapacity: 6, coverage: 150, netGap: -2, bedNeed: 0, unitsAtRisk: 0, unitsPlanned: 1, unitsWithoutStaffing: 0, recommendedRn: 0 };

describe('RTDC ResourcePlanning', () => {
  it('shows no demo recommendation when no unit needs staff', () => {
    render(<ResourcePlanning kpis={COVERED_KPIS} demandVsCapacity={[COVERED]} recommendations={[]} />);
    expect(screen.queryByText('BURN3')).not.toBeInTheDocument();
    expect(screen.queryByText('Add 2 RNs')).not.toBeInTheDocument();
    expect(screen.getByText('All units staffed to predicted demand — no action needed')).toBeInTheDocument();
  });

  it('says predictions are missing instead of reporting full coverage', () => {
    render(<ResourcePlanning kpis={NO_KPIS} demandVsCapacity={[]} recommendations={[]} />);
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
    expect(screen.queryByText(/no action needed/)).not.toBeInTheDocument();
    expect(screen.getAllByText('No predictions recorded for this horizon').length).toBeGreaterThan(0);
  });

  it('does not clear units that have no staffing plan', () => {
    const unknown = { ...COVERED, unitId: 2, unit: '6E', staffedCapacity: null, gap: null, coverage: null, recommendedRn: null, status: 'neutral' };
    render(<ResourcePlanning kpis={{ ...COVERED_KPIS, unitsPlanned: 2, unitsWithoutStaffing: 1 }} demandVsCapacity={[COVERED, unknown]} recommendations={[]} />);
    expect(screen.queryByText(/All units staffed/)).not.toBeInTheDocument();
    expect(screen.getByText('No gap where staffed capacity is known. 1 of 2 units has none recorded.')).toBeInTheDocument();
  });
});

describe('RTDC Resources', () => {
  const show = (props: object) => {
    vi.mocked(usePage).mockReturnValue({ props } as never);
    render(<Resources />);
  };
  const kpis = { staffCoverage: null, staffRequired: null, staffPresent: null, staffGap: null, unitsShort: null, ratioBreaches: null, openRequests: 0, bedsAvailable: 12, bedOccupancy: 80, unitsTracked: 0, unitsTotal: 6 };
  const unit = { unitId: 1, unit: '5E', required: 5, present: 5 };

  beforeEach(() => vi.mocked(usePage).mockReset());

  it('does not claim every unit is within target when no plan is recorded', () => {
    show({ kpis, staffingByUnit: [], gaps: [], openRequests: [] });
    expect(screen.queryByText(/every unit is within target/)).not.toBeInTheDocument();
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
    expect(screen.getAllByText("No staffing plans recorded for today's day shift").length).toBeGreaterThan(0);
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('limits an all-clear to the units that have a plan', () => {
    show({ kpis: { ...kpis, staffCoverage: 100, staffRequired: 5, staffPresent: 5, unitsShort: 0, ratioBreaches: 0, unitsTracked: 1 }, staffingByUnit: [unit], gaps: [], openRequests: [] });
    expect(screen.getByText('No gaps in the 1 of 6 units with a staffing plan today')).toBeInTheDocument();
  });

  it('says when a request has no owner', () => {
    show({ kpis, staffingByUnit: [], gaps: [], openRequests: [{ id: 1, unit: '5E', role: 'RN', priority: 'stat', headcount: 1, shift: 'Day', shiftDate: '', neededBy: null, owner: null }] });
    expect(screen.getByText('Not assigned')).toBeInTheDocument();
  });
});

describe('RTDC Utilization', () => {
  it('shows an empty state instead of a green 0% when no census is recorded', () => {
    render(<Utilization houseSummary={{ unitCount: 0 }} kpis={[]} unitCensus={[]} occupancyByUnit={[]} occupancyTrend={[]} />);
    expect(screen.getByText('No census reporting — utilization data is unavailable')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });
});
