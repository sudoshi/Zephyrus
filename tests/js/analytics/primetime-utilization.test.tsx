import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OverviewView from '@/Components/Analytics/PrimetimeUtilization/Views/OverviewView';
import TrendsView from '@/Components/Analytics/PrimetimeUtilization/Views/TrendsView';
import DayOfWeekView from '@/Components/Analytics/PrimetimeUtilization/Views/DayOfWeekView';
import ServiceAnalysisView from '@/Components/Analytics/PrimetimeUtilization/Views/ServiceAnalysisView';
import ProviderAnalysisView from '@/Components/Analytics/PrimetimeUtilization/Views/ProviderAnalysisView';
import LocationComparisonView from '@/Components/Analytics/PrimetimeUtilization/Views/LocationComparisonView';

type ChartProps = { data: unknown; keys?: string[] };
const chart = (kind: string) => ({ data }: ChartProps) => <pre data-testid={kind}>{JSON.stringify(data)}</pre>;
vi.mock('@nivo/bar', () => ({ ResponsiveBar: (p: ChartProps) => chart('bar')(p) }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: (p: ChartProps) => chart('line')(p) }));
vi.mock('@nivo/pie', () => ({ ResponsivePie: (p: ChartProps) => chart('pie')(p) }));
vi.mock('@/Contexts/DarkModeContext', () => ({ useDarkMode: () => ({ isDarkMode: false }) }));

const day = (utilization: number | null, cases: number) => ({ utilization, nonPrime: utilization === null ? null : 10, cases });
const week = { Monday: day(72, 4), Tuesday: day(null, 0), Wednesday: day(60, 3), Thursday: day(61, 2), Friday: day(62, 1) };
const roll = { primeTimeUtilization: 72, nonPrimeTimePercentage: 10, totalCases: 10, casesInPrimeTime: 9, casesInNonPrimeTime: 1 };
const unknown = { primeTimeUtilization: null, nonPrimeTimePercentage: null, totalCases: 3, casesInPrimeTime: null, casesInNonPrimeTime: null };
const trends = { primeTimeUtilization: [{ month: 'Nov 26', value: 72 }], nonPrimeTimePercentage: [{ month: 'Nov 26', value: 10 }] };
const review = {
  primeTimeCurrent: 70, primeTimePrevious: null, workDuringPrimeTimeCurrent: 20, workDuringPrimeTimePrevious: null,
  numOfCasesCurrent: 5, potentialCases: 7, additionalCasePotential: 2, ORsPerWeekAvailable: 1.5, ORsPerWeekNeeded: 1,
  ORDifference: -0.5, numOfCasesWeekend: 0, ORsNeededPerWeekend: 0, percentWeekendWork: 0,
};
const DATA = {
  overallMetrics: roll,
  utilizationData: [{ month: 'Nov 26', utilization: 72, nonPrime: 10 }],
  sites: { MOR: { ...roll, trends }, SAT: { ...unknown, trends } },
  weekdayData: { MOR: week },
  services: { Ortho: roll },
  providers: { 'Dr A': { service: 'Ortho', ...roll }, 'Dr B': { service: 'Ortho', ...unknown } },
  serviceAnalysis: { 'Grand Total': review },
};
const filters = { selectedHospital: '', selectedLocation: '', selectedSpecialty: '', dateRange: {} };
const charts = (kind: string) => screen.getAllByTestId(kind).map((node) => JSON.parse(node.textContent ?? 'null'));

describe('Primetime OverviewView', () => {
  it('plots the recorded monthly utilization and weekday figures', () => {
    render(<OverviewView data={DATA} filters={filters} />);
    expect(charts('line')[0][0].data).toEqual([{ x: 'Nov 26', y: 72 }]);
    expect(charts('line')[1][0].data).toEqual([{ x: 'Nov 26', y: 10 }]);
    expect(charts('bar')[0]).toEqual(Object.entries(week).map(([name, d]) => ({ name, utilization: d.utilization })));
  });

  it('shows unknown metrics as not recorded, not 0%', () => {
    render(<OverviewView data={{ ...DATA, overallMetrics: unknown }} filters={filters} />);
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.getAllByText('Not recorded')).toHaveLength(3);
  });

  it('labels the non-prime case count as an estimate and the percentage as minutes', () => {
    render(<OverviewView data={DATA} filters={filters} />);
    expect(screen.getByText('Share of case minutes outside prime time')).toBeInTheDocument();
    expect(screen.getByText('Estimate: total cases × share of minutes outside prime time')).toBeInTheDocument();
  });
});

describe('Primetime TrendsView', () => {
  it('has no yearly comparison with fixed years', () => {
    render(<TrendsView data={DATA} filters={filters} />);
    expect(screen.queryByText('Yearly Comparison')).not.toBeInTheDocument();
    expect(charts('line')).toHaveLength(2);
  });
});

describe('Primetime DayOfWeekView', () => {
  it('charts recorded weekday utilization and case counts for the first location', () => {
    render(<DayOfWeekView data={DATA} filters={filters} />);
    expect(charts('bar')).toEqual([
      Object.entries(week).map(([name, d]) => ({ name, utilization: d.utilization, nonPrime: d.nonPrime, cases: d.cases })),
      Object.entries(week).map(([name, d]) => ({ name, utilization: d.utilization, nonPrime: d.nonPrime, cases: d.cases })),
    ]);
  });

  it('has no generated time-of-day heat map', () => {
    render(<DayOfWeekView data={DATA} filters={filters} />);
    expect(screen.queryByText('Time of Day Utilization')).not.toBeInTheDocument();
    expect(screen.queryByText(/Data updated/)).not.toBeInTheDocument();
  });

  it('shows an empty state when no weekday is recorded', () => {
    render(<DayOfWeekView data={{ ...DATA, weekdayData: {} }} filters={filters} />);
    expect(screen.getByText('No weekday utilization recorded for this location')).toBeInTheDocument();
  });
});

describe('Primetime tables', () => {
  it('say when the previous period is not recorded and describe the estimates', () => {
    render(<ServiceAnalysisView data={DATA} filters={filters} />);
    expect(screen.getAllByText('Not recorded')).toHaveLength(2);
    expect(screen.getByText(/assume 5 cases per OR-day/)).toBeInTheDocument();
    expect(screen.queryByText(/This panel would contain/)).not.toBeInTheDocument();
  });

  it('do not crash or show 0% for a provider or location without records', () => {
    render(<><ProviderAnalysisView data={DATA} filters={filters} /><LocationComparisonView data={DATA} filters={filters} /></>);
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
    expect(screen.getAllByText('Not recorded')).toHaveLength(6);
  });
});
