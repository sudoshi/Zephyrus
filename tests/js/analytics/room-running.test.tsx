import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OverviewView from '@/Components/Analytics/RoomRunning/Views/OverviewView';
import TrendsView from '@/Components/Analytics/RoomRunning/Views/TrendsView';
import LocationComparisonView from '@/Components/Analytics/RoomRunning/Views/LocationComparisonView';

type ChartProps = { data: unknown };
const chart = (kind: string) => ({ data }: ChartProps) => <pre data-testid={kind}>{JSON.stringify(data)}</pre>;
vi.mock('@nivo/bar', () => ({ ResponsiveBar: (p: ChartProps) => chart('bar')(p) }));
vi.mock('@nivo/line', () => ({ ResponsiveLine: (p: ChartProps) => chart('line')(p) }));
vi.mock('@/Contexts/DarkModeContext', () => ({ useDarkMode: () => ({ isDarkMode: false }) }));

const SITE = {
  averageRoomsRunning: 3.2, totalRooms: 8, utilizationRate: 61.5, totalCases: 40, averageCaseDuration: 95,
  roomsRunningByHour: { '8:00': 2, '9:00': 4 },
};
const hour = [{ time: '8:00', value: 2 }];
const DATA = {
  sites: { 'MOR Main OR': SITE },
  services: {},
  weekdays: { averageRoomsRunning: hour, Monday: hour, Tuesday: hour, Wednesday: hour, Thursday: hour, Friday: hour },
  weekend: hour,
  monthlyTrends: { 'MOR Main OR': [{ month: 'Jun', value: 3 }] },
  yearOverYear: { currentYear: [{ month: 'Jun', value: 3 }], previousYear: [] as { month: string; value: number | null }[] },
  memhOR: {
    dataSeries: {
      maxOccupied: { id: 'Max rooms occupied', color: '#2563EB', data: [{ time: '9', value: 6 }] },
      avgOccupied: { id: 'Average rooms occupied', color: '#0D9488', data: [{ time: '9', value: 4.1 }] },
    },
    statistics: { average: 4.1, averagePlus1StdDev: 4.1, averagePlus2StdDev: 4.1, max: 6, sum: 4 },
  },
};
const filters = { selectedHospital: '', selectedLocation: '', selectedSpecialty: '', dateRange: {} };
const lines = () => screen.getAllByTestId('line').map((node) => JSON.parse(node.textContent ?? 'null'));

describe('Room Running OverviewView', () => {
  it('draws counted rooms only, with no staffing series', () => {
    render(<OverviewView data={DATA} filters={filters} />);
    expect(lines()[0].map((s: { id: string }) => s.id)).toEqual(['Max rooms occupied', 'Average rooms occupied']);
    expect(document.body.textContent).not.toMatch(/staffing/i);
  });

  it('has no controls that change nothing', () => {
    render(<OverviewView data={DATA} filters={filters} />);
    expect(screen.queryByText('Start Date')).not.toBeInTheDocument();
    expect(screen.queryByText('MEMH OR')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows unknown utilization as not recorded', () => {
    const site = { ...SITE, totalRooms: 0, utilizationRate: null };
    render(<OverviewView data={{ ...DATA, sites: { 'MOR Main OR': site } }} filters={filters} />);
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    expect(lines()[2].map((s: { id: string }) => s.id)).toEqual(['Rooms Running']);
  });
});

describe('Room Running TrendsView', () => {
  it('says so when no earlier year is recorded', () => {
    render(<TrendsView data={DATA} filters={filters} />);
    expect(lines()).toHaveLength(1);
    expect(screen.getByText(/No room running data is recorded for the year before/)).toBeInTheDocument();
  });

  it('draws the earlier year when it is recorded', () => {
    const yearOverYear = { ...DATA.yearOverYear, previousYear: [{ month: 'Jun', value: 2.5 }] };
    render(<TrendsView data={{ ...DATA, yearOverYear }} filters={filters} />);
    expect(lines()[1][1]).toEqual({ id: 'Previous Year', data: [{ x: 'Jun', y: 2.5 }] });
  });
});

describe('Room Running LocationComparisonView', () => {
  it('prints the peak hour once', () => {
    render(<LocationComparisonView data={DATA} filters={filters} />);
    expect(screen.getByRole('row', { name: 'MOR Main OR 9:00 4 50.0%' })).toBeInTheDocument();
  });

  it('does not divide by an unknown number of rooms', () => {
    render(<LocationComparisonView data={{ ...DATA, sites: { 'MOR Main OR': { ...SITE, totalRooms: 0 } } }} filters={filters} />);
    expect(screen.getByRole('row', { name: 'MOR Main OR 9:00 4 Not recorded' })).toBeInTheDocument();
  });
});
