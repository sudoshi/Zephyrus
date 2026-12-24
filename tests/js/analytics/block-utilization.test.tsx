import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import ServiceView from '@/Components/Analytics/BlockUtilization/Views/ServiceView';
import TrendView from '@/Components/Analytics/BlockUtilization/Views/TrendView';
import DayOfWeekView from '@/Components/Analytics/BlockUtilization/Views/DayOfWeekView';
import LocationView from '@/Components/Analytics/BlockUtilization/Views/LocationView';
import BlockView from '@/Components/Analytics/BlockUtilization/Views/BlockView';
import DetailsView from '@/Components/Analytics/BlockUtilization/Views/DetailsView';
import NonPrimeView from '@/Components/Analytics/BlockUtilization/Views/NonPrimeView';

type ChartProps = { data: unknown };
const chart = (kind: string) => ({ data }: ChartProps) => <pre data-testid={kind}>{JSON.stringify(data)}</pre>;
vi.mock('@nivo/bar', () => ({ ResponsiveBar: (p: ChartProps) => chart('bar')(p) }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: (p: ChartProps) => chart('line')(p) }));
vi.mock('@nivo/pie', () => ({ ResponsivePie: (p: ChartProps) => chart('pie')(p) }));

const service = (name: string, inBlock: number) => ({
  name, sites: ['Main OR'], metrics: { inBlockUtilization: inBlock, totalBlockUtilization: inBlock + 10, nonPrimePercentage: 20 },
});
const DATA = {
  sites: { 'Main OR': { metrics: { inBlockUtilization: '61.0%', totalBlockUtilization: '74.0%', nonPrimePercentage: '18.0%' }, services: [] } },
  overallMetrics: { inBlockUtilization: 61, totalBlockUtilization: 74, nonPrimePercentage: 18 },
  serviceData: [service('Vascular', 71), service('Plastics', 55), service('Thoracic', 48), service('ENT', 40)],
  trendData: { inBlock: [{ x: '2026-06-01', y: 61 }], total: [{ x: '2026-06-01', y: 74 }] },
  dayOfWeekData: [{ name: 'Monday', utilization: 58.4 }, { name: 'Saturday', utilization: 12.5 }],
  nonPrimeTimeTrendData: [{ x: '2026-06-01', y: 18 }],
  serviceNonPrime: {
    Vascular: { nonPrime: 14.2, prime: 85.8, trend: '-1.1 pts', status: 'Improving' },
    ENT: { nonPrime: 33.3, prime: 66.7, trend: null, status: null },
  },
  blockData: [
    { name: 'Vascular Block', specialty: 'Vascular', location: 'Main OR', utilization: 81, below70: false, sites: ['Main OR'] },
    { name: 'ENT Block', specialty: 'ENT', location: 'Main OR', utilization: 50, below70: true, sites: ['Main OR'] },
  ],
  locationData: [{
    name: 'Main OR', hospital: 'Main OR', utilization: 61, totalBlockUtilization: 74, nonPrimePercentage: 18,
    utilizationTrend: null, specialties: ['Vascular'], services: [{ service_name: 'Vascular', in_block_utilization: 71 }],
  }],
  nonPrimeData: { weekendCases: null as number | null, afterHoursCases: 0 as number | null, trend: [{ x: '2026-06-01', y: 18 }] },
};
const filters = { selectedHospital: '', selectedLocation: '', selectedSpecialty: '', dateRange: {} };
const text = () => document.body.textContent ?? '';
const LITERAL_CHIPS = /\+2\.3%|\+1\.8%|-0\.7%|-1\.5%/;

describe('Block Utilization views show only the payload', () => {
  it('ServiceView ranks the services it was sent', () => {
    render(<ServiceView data={DATA} filters={filters} />);
    expect(text()).not.toMatch(LITERAL_CHIPS);
    expect(text()).not.toMatch(/Orthopedics|Neurosurgery|Urology|Gynecology/);
    const lists = screen.getAllByRole('list');
    expect(within(lists[0]).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Vascular71.0%', 'Plastics55.0%', 'Thoracic48.0%']);
    expect(within(lists[1]).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['ENT40.0%']);
  });

  it('ServiceView does not fall back to the overall figures when a filter matches nothing', () => {
    render(<ServiceView data={DATA} filters={{ ...filters, selectedSpecialty: 'Urology' }} />);
    expect(screen.queryByText('61.0%')).not.toBeInTheDocument();
    expect(screen.getAllByText('N/A')).toHaveLength(3);
  });

  it('DayOfWeekView draws the recorded days', () => {
    render(<DayOfWeekView data={DATA} filters={filters} />);
    expect(JSON.parse(screen.getByTestId('bar').textContent ?? '')).toEqual([
      { day: 'Monday', utilization: 58.4 }, { day: 'Saturday', utilization: 12.5 },
    ]);
    expect(screen.getByText('12.5%')).toBeInTheDocument();
    expect(text()).not.toMatch(LITERAL_CHIPS);
    expect(text()).not.toMatch(/Afternoon|Optimize Friday|74\.2%/);
  });

  it('TrendView has no written findings about weeks nobody computed', () => {
    render(<TrendView data={DATA} filters={filters} />);
    expect(text()).not.toMatch(LITERAL_CHIPS);
    expect(text()).not.toMatch(/Week 10|Steady Improvement|holiday|75% in-block/);
    expect(screen.getAllByTestId('line')).toHaveLength(2);
  });

  it('LocationView names no other hospital and shows a missing trend as not recorded', () => {
    render(<LocationView data={DATA} filters={filters} />);
    expect(text()).not.toMatch(/VORH|MARH/);
    expect(screen.getByRole('row', { name: 'Main OR 61.0% 74.0% 18.0% Not recorded' })).toBeInTheDocument();
  });

  it('BlockView counts low utilization instead of a release rate', () => {
    render(<BlockView data={DATA} filters={filters} />);
    expect(text()).not.toMatch(/Release|Nested Panels|87\.5%|64\.2%|Morning Blocks|12% higher/);
    expect(screen.getByText('Block Groups Below 70%')).toBeInTheDocument();
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
  });

  it('DetailsView labels the utilization band, not a release status', () => {
    render(<DetailsView data={DATA} filters={filters} />);
    expect(text()).not.toMatch(/Released|Active/);
    expect(screen.getByRole('row', { name: /ENT Block .* Below 70%/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Vascular Block .* 70% or above/ })).toBeInTheDocument();
  });

  it('NonPrimeView shows each service its own figures', () => {
    render(<NonPrimeView data={DATA} filters={filters} />);
    expect(screen.getByRole('row', { name: 'Vascular 14.2% 85.8% -1.1 pts Improving' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'ENT 33.3% 66.7% Not recorded Not recorded' })).toBeInTheDocument();
    expect(text()).not.toMatch(LITERAL_CHIPS);
    expect(text()).not.toMatch(/Orthopedics|Neurosurgery/);
    expect(screen.getAllByTestId('pie')).toHaveLength(1);
  });
});
