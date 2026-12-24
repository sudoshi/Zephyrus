import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OverviewView from '@/Components/Analytics/ORUtilization/Views/OverviewView';
import RoomAnalysisView from '@/Components/Analytics/ORUtilization/Views/RoomAnalysisView';
import SpecialtyAnalysisView from '@/Components/Analytics/ORUtilization/Views/SpecialtyAnalysisView';
import OpportunityAnalysisView from '@/Components/Analytics/ORUtilization/Views/OpportunityAnalysisView';
import TrendsView from '@/Components/Analytics/ORUtilization/Views/TrendsView';

type ChartProps = { data: unknown };
const chart = (kind: string) => ({ data }: ChartProps) => <pre data-testid={kind}>{JSON.stringify(data)}</pre>;
vi.mock('@nivo/bar', () => ({ ResponsiveBar: (p: ChartProps) => chart('bar')(p) }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: (p: ChartProps) => chart('line')(p) }));
vi.mock('@nivo/pie', () => ({ ResponsivePie: (p: ChartProps) => chart('pie')(p) }));

const data = (utilization: number | null) => ({
  locations: {
    'MOR OR': {
      fullName: 'Main OR', utilization, casesPerDay: 2, averageTurnoverTime: null, averageCaseDuration: null,
      rooms: [
        { name: 'OR 1', room: 'OR 1', utilization, primeTimeUtilization: utilization, nonPrimeTimeUtilization: utilization, cases: 7 },
        { name: 'OR 2', room: 'OR 2', utilization: null, primeTimeUtilization: null, nonPrimeTimeUtilization: null, cases: 1 },
      ],
    },
  },
  specialties: { Vascular: { primeTimeShare: 71.2, totalCases: 8, averageCaseDuration: 90, averageTurnoverTime: 28 } },
  trends: { 'MOR OR': { utilization: utilization === null ? [] : [{ month: 'Jun 2026', value: utilization }] } },
});
const derived = (known: boolean) => ({
  efficiencyRatio: known ? 82 : null,
  opportunity: { utilizationGap: known ? 7.5 : null, potentialAdditionalCases: known ? 4 : null, targetUtilization: 80 },
});
const charts = (kind: string) => screen.getAllByTestId(kind).map((node) => JSON.parse(node.textContent ?? 'null'));
const text = () => document.body.textContent ?? '';

describe('OR Utilization views', () => {
  it('Overview keeps unknown figures unknown', () => {
    render(<OverviewView data={data(null)} derivedMetrics={derived(false)} />);
    expect(text()).toContain('Efficiency Ratio');
    expect(screen.getByText('Utilization Gap').closest('.p-3')).toHaveTextContent('Not recorded');
    expect(screen.getByText('Potential Cases').closest('.p-3')).toHaveTextContent('Not recorded');
    expect(text()).not.toMatch(/(^|[^\d.])0(\.0)?%/);
  });

  it('Overview shows no revenue or benchmark that nothing records', () => {
    render(<OverviewView data={data(72.5)} derivedMetrics={derived(true)} />);
    expect(text()).not.toMatch(/Revenue|\$|benchmark|peer institutions|2-3%|by just 5%/);
    expect(text()).toContain('7.5%');
  });

  it('Overview averages only the rooms with recorded utilization', () => {
    render(<OverviewView data={data(72.5)} derivedMetrics={derived(true)} />);
    expect(text()).toContain('Avg of 12 h day72.5%');
    expect(text()).not.toContain('36.3%');
  });

  it('Rooms are plotted as the percentages and counts that were sent', () => {
    render(<RoomAnalysisView data={data(72.5)} />);
    expect(charts('bar')).toEqual([
      [{ name: 'OR 1', utilization: 72.5 }, { name: 'OR 2', utilization: null }],
      [{ name: 'OR 1', cases: 7 }, { name: 'OR 2', cases: 1 }],
    ]);
    expect(screen.getByText(/Not recorded for: OR 2/)).toBeInTheDocument();
  });

  it('Specialties use the recorded cases, prime-time share and turnover', () => {
    render(<SpecialtyAnalysisView data={data(72.5)} />);
    expect(charts('pie')[0]).toEqual([{ id: 'Vascular', label: 'Vascular', value: 8 }]);
    expect(charts('bar')).toEqual([[{ specialty: 'Vascular', primeTimeShare: 71.2 }], [{ specialty: 'Vascular', turnoverTime: 28 }]]);
  });

  it('Trends and opportunity do not multiply a percentage by 100', () => {
    render(<TrendsView data={data(72.5)} />);
    expect(charts('line')[0][0].data).toEqual([{ x: 'Jun 2026', y: 72.5 }]);
    render(<OpportunityAnalysisView data={data(72.5)} derivedMetrics={derived(true)} />);
    expect(text()).toContain('72.5%');
    expect(text()).toContain('80%');
    expect(text()).not.toMatch(/7250%|8000%/);
  });

  it('Opportunity shows unknown utilization as unknown', () => {
    render(<OpportunityAnalysisView data={data(null)} derivedMetrics={derived(false)} />);
    expect(screen.getAllByText('Not recorded')).toHaveLength(2);
  });
});
