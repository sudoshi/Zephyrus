import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import DemandAnalysis from '@/Pages/Predictions/DemandAnalysis';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/Components/Dashboard/Charts/BarChart', () => ({ BarChart: () => <div data-testid="service-chart" /> }));
vi.mock('recharts', async (original) => ({
  ...(await original<typeof import('recharts')>()),
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div data-testid="chart">{children}</div>,
}));

const PROPS = {
  metrics: { projectedVolume: 252, currentVolume: 313, projectedDeltaPct: -19.5, growthRatePct: 2.4, seasonalityScore: 3, seasonalityLabel: 'Low', modelAccuracyPct: 88 },
  series: [
    { label: 'Nov 2026', actual: 200 },
    { label: 'Dec 2026', actual: 400 },
    { label: 'Jan 2027', forecast: 252, lower: 180, upper: 320 },
  ],
  byService: [{ service: 'Orthopedics', current: 80, projected: 70 }],
  hasData: true,
  projectionMethod: 'OLS linear trend',
};

describe('Predictions DemandAnalysis', () => {
  it('lists recorded months against the busiest month and leaves forecast months out', () => {
    render(<DemandAnalysis {...PROPS} />);
    const rows = screen.getAllByRole('row').map((row) => row.textContent);
    expect(rows).toContain('Nov 202620050%');
    expect(rows).toContain('Dec 2026400100%');
    expect(rows.some((row) => row?.includes('Jan 2027'))).toBe(false);
  });

  it('has no controls that change nothing', () => {
    render(<DemandAnalysis {...PROPS} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it('says a missing change is not recorded instead of printing nothing', () => {
    render(<DemandAnalysis {...PROPS} metrics={{ ...PROPS.metrics, projectedDeltaPct: null }} />);
    expect(document.body.textContent).toContain('Not recorded vs current volume');
  });
});
