import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import ResourcePlanning from '@/Pages/Predictions/ResourcePlanning';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('recharts', async (original) => ({
  ...(await original<typeof import('recharts')>()),
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div data-testid="chart">{children}</div>,
}));

const PLAN = {
  metrics: {
    requiredStaff: { value: 11, previousValue: 8 },
    requiredRooms: { value: 3, available: 4, previousValue: 2 },
    projectedUtilization: { value: 62.5, previousValue: 50 },
    requiredOrHours: { value: 520, previousValue: 400 },
  },
  series: [{ label: 'Jun 2026', actual: 400, forecast: 400 }, { label: 'Jul 2026', forecast: 520 }],
  requirements: [{ date: 'Jul 2026', demand: 3, capacity: 4 }],
  byMonth: [{ month: 'Jul 2026', staff: 11, rooms: 3, sessions: 130, orHours: 520 }],
  available: { rooms: 4, surgeons: 9 },
  staffPerRoom: 3.6,
  comparedWith: 'Jun 2026',
  hasData: true,
};
const show = (resourcePlan: unknown) => {
  vi.mocked(usePage).mockReturnValue({ props: { resourcePlan } } as unknown as ReturnType<typeof usePage>);
  render(<ResourcePlanning />);
};
const text = () => document.body.textContent ?? '';

describe('Predictions ResourcePlanning', () => {
  beforeEach(() => vi.mocked(usePage).mockReset());

  it('labels required staff as an estimate and claims no staffed number', () => {
    show(PLAN);
    expect(screen.getByText('Required Staff (estimate)')).toBeInTheDocument();
    expect(text()).toContain('3.6 staff per required room');
    expect(text()).toContain('+3 vs. Jun 2026');
    expect(text()).not.toMatch(/staffed/i);
    expect(text()).toContain('4 rooms with recorded cases');
  });

  it('shows unknown tiles, not zeros, without history', () => {
    const none = { value: null, previousValue: null };
    show({
      ...PLAN, hasData: false, series: [], requirements: [], byMonth: [], comparedWith: null, available: { rooms: null, surgeons: null },
      metrics: { requiredStaff: none, requiredRooms: { ...none, available: null }, projectedUtilization: none, requiredOrHours: none },
    });
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.getAllByText('No case history recorded')).toHaveLength(4);
    expect(text()).not.toMatch(/0 OR-hr|0%/);
  });

  it('has no controls that change nothing', () => {
    show(PLAN);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText('Equipment')).not.toBeInTheDocument();
  });

  it('lists required rooms against rooms with recorded cases, month by month', () => {
    show({ ...PLAN, requirements: [{ date: 'Jul 2026', demand: 3, capacity: 4 }, { date: 'Aug 2026', demand: 5, capacity: 4 }] });
    const rows = screen.getAllByRole('row').map((row) => row.textContent);
    expect(rows).toContain('Jul 2026341 spare');
    expect(rows).toContain('Aug 202654Short by 1');
  });
});
