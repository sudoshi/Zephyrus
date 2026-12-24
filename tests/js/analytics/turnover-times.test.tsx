import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import HourlyAnalysisView from '@/Components/Analytics/TurnoverTimes/Views/HourlyAnalysisView';
import TrendsView from '@/Components/Analytics/TurnoverTimes/Views/TrendsView';
import LocationComparisonView from '@/Components/Analytics/TurnoverTimes/Views/LocationComparisonView';
import ServiceAnalysisView from '@/Components/Analytics/TurnoverTimes/Views/ServiceAnalysisView';

type ChartProps = { data: unknown };
const chart = (kind: string) => ({ data }: ChartProps) => <pre data-testid={kind}>{JSON.stringify(data)}</pre>;
vi.mock('@nivo/bar', () => ({ ResponsiveBar: (p: ChartProps) => chart('bar')(p) }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: (p: ChartProps) => chart('line')(p) }));
vi.mock('@nivo/pie', () => ({ ResponsivePie: (p: ChartProps) => chart('pie')(p) }));

const SITE = {
  medianTurnoverTime: 30, averageTurnoverTime: 31.5, totalCases: 12, totalTurnovers: 9,
  turnoverDistribution: {}, rooms: [],
  trends: { medianTurnoverTime: [{ month: 'Nov', value: 30 }], averageTurnoverTime: [{ month: 'Nov', value: 31.5 }] },
  dayOfWeek: [{ day: 'Monday', medianTurnoverTime: 28, averageTurnoverTime: 29.5, turnovers: 4 }],
  timeOfDay: [{ range: '8:00-10:00', medianTurnoverTime: 27, averageTurnoverTime: 33, turnovers: 5 }],
};
const DATA = { sites: { 'Main OR': SITE }, services: { Ortho: { medianTurnoverTime: null, averageTurnoverTime: null, totalCases: 3, totalTurnovers: 0 } } };
const filters = { selectedHospital: '', selectedLocation: '', selectedSpecialty: '', dateRange: {} };

const charts = (kind: string) => screen.getAllByTestId(kind).map((node) => JSON.parse(node.textContent ?? 'null'));

describe('Turnover HourlyAnalysisView', () => {
  it('draws the recorded time-of-day and day-of-week series', () => {
    render(<HourlyAnalysisView data={DATA} filters={filters} />);
    expect(charts('bar')).toEqual([
      [{ range: '8:00-10:00', Median: 27, Average: 33 }],
      [{ day: 'Monday', Median: 28, Average: 29.5 }],
    ]);
    expect(screen.queryByTestId('line')).not.toBeInTheDocument();
  });

  it('lists only recorded windows, without an efficiency score', () => {
    render(<HourlyAnalysisView data={DATA} filters={filters} />);
    expect(screen.getByRole('row', { name: /8:00-10:00 .*27 min.*33 min.* 5/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.queryByText('Efficiency Score')).not.toBeInTheDocument();
    expect(screen.queryByText('278')).not.toBeInTheDocument();
  });

  it('shows an empty state when no window is recorded', () => {
    render(<HourlyAnalysisView data={{ sites: { 'Main OR': { ...SITE, timeOfDay: [], dayOfWeek: [] } } }} filters={filters} />);
    expect(screen.queryByTestId('bar')).not.toBeInTheDocument();
    expect(screen.getByText('No turnovers recorded for this location')).toBeInTheDocument();
  });
});

describe('Turnover TrendsView', () => {
  it('has no year-over-year panel, because no earlier year is sent', () => {
    render(<TrendsView data={DATA} filters={filters} />);
    expect(screen.queryByText(/Year-over-Year/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Previous Year/)).not.toBeInTheDocument();
    expect(charts('line')).toHaveLength(2);
  });
});

describe('Turnover comparisons', () => {
  it('do not score sites or services on an undefined efficiency scale', () => {
    render(<><LocationComparisonView data={DATA} filters={filters} /><ServiceAnalysisView data={DATA} filters={filters} /></>);
    expect(screen.queryByText(/Efficiency Score/)).not.toBeInTheDocument();
    expect(JSON.stringify(charts('bar'))).not.toContain('Efficiency Score');
  });

  it('shows a service without turnovers as not available', () => {
    render(<ServiceAnalysisView data={DATA} filters={filters} />);
    expect(screen.getByRole('row', { name: 'Ortho N/A N/A 3 0' })).toBeInTheDocument();
  });
});
