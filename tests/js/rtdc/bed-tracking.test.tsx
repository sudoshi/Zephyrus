import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BedTracking from '@/Pages/RTDC/BedTracking';

vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const METRICS = {
  'total-beds': 40, occupied: 38, available: 1, occupancy: 95, turnover: 1, blocked: 0,
  'pend-admit': 3, 'pend-discharge': 2, 'pend-transfer': 0, 'ed-boarding': 1, 'net-position': -1,
};
const UNIT = { unitId: 1, name: '5E', type: 'Med/Surg', staffed: 40, occupied: 38, blocked: 0, available: 1, occupancyPct: 95, acuityAdjustedPct: 96, status: 'critical' as const };

describe('BedTracking', () => {
  it('shows the recorded counts', () => {
    render(<BedTracking bedMetrics={METRICS} unitCensus={[UNIT]} />);
    expect(screen.getByText('38/40 occupied · 1 open across 1 unit')).toBeInTheDocument();
    expect(screen.getByText('-1')).toBeInTheDocument();
  });

  it('shows no trend, because no history is sent', () => {
    render(<BedTracking bedMetrics={METRICS} unitCensus={[UNIT]} />);
    expect(screen.queryByText(/[▲▼▬]/)).not.toBeInTheDocument();
  });

  it('never fills in demo values or demo units', () => {
    const missing = Object.fromEntries(Object.keys(METRICS).map((key) => [key, null]));
    render(<BedTracking bedMetrics={missing} unitCensus={[]} />);

    expect(screen.getByText('No bed census recorded')).toBeInTheDocument();
    expect(screen.getByText('No units reporting census')).toBeInTheDocument();
    expect(screen.queryByText('MICU')).not.toBeInTheDocument();
    expect(screen.queryByText('500')).not.toBeInTheDocument();
    expect(screen.getAllByText('Not recorded')).toHaveLength(11);
  });
});
