import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EfficiencyMetricsCard from '@/Components/Analytics/ORUtilization/EfficiencyMetricsCard';
import OpportunityMetricsCard from '@/Components/Analytics/ORUtilization/OpportunityMetricsCard';
import RoomUtilizationCard from '@/Components/Analytics/ORUtilization/RoomUtilizationCard';
import UtilizationTrendsCard from '@/Components/Analytics/ORUtilization/UtilizationTrendsCard';

vi.mock('@/Components/ui/charts', () => ({ BarChart: () => null, LineChart: () => null }));

// Amber and green text on the light surface is below 4.5:1, so the band must be
// carried by a label and an icon, never by the color of the figure.
function expectReadable(figure: string, label: string | null): void {
  const value = screen.getAllByText(figure)[0];
  expect(value.className).not.toMatch(/text-healthcare-(success|warning|critical|info)/);
  if (label) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
}

const room = (utilization: number) => [
  { room: 'OR 1', utilization, primeTimeUtilization: utilization, nonPrimeTimeUtilization: 10 },
];
const trend = (utilization: number) => [{ date: '2026-12-01', utilization }];

describe('OR utilization figures', () => {
  it.each([[82, '80% or more'], [74, null], [62.3, 'Below 70%'], [41, 'Below 60%']])('labels room utilization of %s%%', (value, label) => {
    render(<RoomUtilizationCard roomData={room(value)} />);
    expectReadable(`${value.toFixed(1)}%`, label);
  });

  it.each([[90, '85% or more'], [80, null], [70, 'Below 75%'], [50, 'Below 65%']])('labels an efficiency ratio of %s%%', (value, label) => {
    render(<EfficiencyMetricsCard efficiencyRatio={value} />);
    expectReadable(`${value.toFixed(1)}%`, label);
  });

  it.each([[-2, 'At target'], [4, null], [8, 'More than 5 points short'], [15, 'More than 10 points short']])('labels a utilization gap of %s points', (value, label) => {
    render(<OpportunityMetricsCard utilizationGap={value} currentUtilization={60} targetUtilization={75} />);
    expectReadable(`${value.toFixed(1)}%`, label);
  });

  it.each([[60, '+20.0%', 'Up more than 5%'], [50, '0.0%', null], [49, '-2.0%', 'Down less than 5%'], [40, '-20.0%', 'Down 5% or more']])('labels a change to %s%% from 50%%', (value, figure, label) => {
    render(<UtilizationTrendsCard trendsData={trend(value)} comparisonTrendsData={trend(50)} showComparison />);
    expectReadable(figure, label);
  });
});
