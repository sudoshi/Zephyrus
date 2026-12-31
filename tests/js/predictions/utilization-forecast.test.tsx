import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import UtilizationForecast from '@/Pages/Predictions/UtilizationForecast';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('recharts', async (original) => ({
  ...(await original<typeof import('recharts')>()),
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div data-testid="chart">{children}</div>,
}));

const FORECAST = {
  metrics: {
    predictedUtilization: 59.3, predictedUtilizationTrend: 5.8, currentUtilization: 53.5,
    confidence: 83, predictionRange: 11.8, historicalAccuracy: 93,
    projectedCaseVolume: 252, projectedCaseTrend: -19.5,
    bottleneckRisk: 'Low', bottleneckRiskLevel: 'success',
    targetUtilization: 80, horizonMonths: 1, timeframe: 'month',
  },
  series: [], factors: [], hasData: false,
};
const text = () => document.body.textContent ?? '';

describe('UtilizationForecast', () => {
  it('shows the prediction range and its interval instead of a confidence score', () => {
    render(<UtilizationForecast forecast={FORECAST} />);
    expect(screen.getByText('Prediction Range')).toBeInTheDocument();
    expect(text()).toContain('±11.8 pts');
    expect(text()).toContain('47.5% to 71.1% · 95% interval');
    expect(text()).not.toMatch(/Confidence Level|83%|historical accuracy/i);
  });

  it('states the change in points against the last recorded month', () => {
    render(<UtilizationForecast forecast={FORECAST} />);
    expect(text()).toContain('+5.8 pts vs. the last recorded month');
  });

  it('keeps the interval inside 0 to 100', () => {
    render(<UtilizationForecast forecast={{ ...FORECAST, metrics: { ...FORECAST.metrics, predictedUtilization: 95, predictionRange: 12 } }} />);
    expect(text()).toContain('83% to 100% · 95% interval');
  });

  it('lists each forecast period with its interval, and offers no date range that does nothing', () => {
    render(<UtilizationForecast forecast={{
      ...FORECAST,
      hasData: true,
      series: [
        { label: 'Dec 2026', type: 'historical', actual: 53.5 },
        { label: 'Jan 2027', type: 'forecast', forecast: 59.3, lower: 47.5, upper: 71.1 },
      ],
    }} />);
    const rows = screen.getAllByRole('row').map((row) => row.textContent);
    expect(rows).toContain('Jan 202759.3%47.5% to 71.1%');
    expect(rows.some((row) => row?.includes('Dec 2026'))).toBe(false);
    expect(document.querySelector('input[type="date"]')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Forecast horizon' })).toBeInTheDocument();
  });
});
