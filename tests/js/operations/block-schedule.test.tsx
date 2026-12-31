import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import BlockSchedule from '@/Pages/Operations/BlockSchedule';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

const CELL = {
  date: '2026-06-01', hasBlock: true, service: 'Vascular', surgeon: null, timeRange: '07:30–15:30',
  utilization: null, casesScheduled: null, casesPerformed: null, statusTier: null, statusLabel: null,
};
const CALENDAR = {
  rangeLabel: 'Jun 1, 2026',
  days: [{ date: '2026-06-01', label: 'Jun 1', weekday: 'Mon' }],
  rows: [{ room: 'OR 1', cells: [CELL] }],
};
const METRICS = { totalBlocks: 4, recordedBlocks: 3, utilization: 78, utilizationChange: 5.5, below70: 1, atLeast90: 1 };
const text = () => document.body.textContent ?? '';

describe('BlockSchedule', () => {
  it('names the utilization bands instead of releases and requests', () => {
    render(<BlockSchedule metrics={METRICS} calendar={CALENDAR} />);
    expect(screen.getByText('Below 70% used')).toBeInTheDocument();
    expect(screen.getByText('90% or more used')).toBeInTheDocument();
    expect(text()).toContain('+5.5 pts vs. the earlier half of the range');
    expect(text()).not.toMatch(/Released|Requests|pending|vs\. target|last period/i);
  });

  it('shows unknown figures without demo numbers when nothing is recorded', () => {
    render(<BlockSchedule metrics={{ totalBlocks: 0, recordedBlocks: 0, utilization: null, utilizationChange: null, below70: null, atLeast90: null }} calendar={{ rangeLabel: '', days: [], rows: [] }} />);
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(text()).not.toMatch(/48|82%/);
    expect(screen.getByText('No block allocations recorded')).toBeInTheDocument();
  });

  it('has no controls that do nothing', () => {
    render(<BlockSchedule metrics={METRICS} calendar={CALENDAR} />);
    expect(screen.queryByText('Add Block')).not.toBeInTheDocument();
    expect(screen.queryByText('Orthopedics')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Week' })).not.toBeInTheDocument();
  });

  it('tells a block that has not happened from one nobody recorded', () => {
    const rows = [{ room: 'OR 1', cells: [CELL, { ...CELL, date: '2026-06-02', upcoming: true }] }];
    const days = [...CALENDAR.days, { date: '2026-06-02', label: 'Jun 2', weekday: 'Tue' }];
    render(<BlockSchedule metrics={METRICS} calendar={{ ...CALENDAR, days, rows }} />);
    expect(screen.getByText('Not recorded')).toBeInTheDocument();
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
  });

  it('names the block holder once per room when it does not change', () => {
    const rows = [{ room: 'OR 1', cells: [CELL, { ...CELL, date: '2026-06-02' }] }];
    const days = [...CALENDAR.days, { date: '2026-06-02', label: 'Jun 2', weekday: 'Tue' }];
    render(<BlockSchedule metrics={METRICS} calendar={{ ...CALENDAR, days, rows }} />);
    expect(screen.getAllByText('Vascular · 07:30–15:30')).toHaveLength(1);
  });

  it('names the holder in each cell when a room changes hands', () => {
    const rows = [{ room: 'OR 1', cells: [CELL, { ...CELL, date: '2026-06-02', service: 'Urology' }] }];
    const days = [...CALENDAR.days, { date: '2026-06-02', label: 'Jun 2', weekday: 'Tue' }];
    render(<BlockSchedule metrics={METRICS} calendar={{ ...CALENDAR, days, rows }} />);
    expect(screen.getByText('Vascular · 07:30–15:30')).toBeInTheDocument();
    expect(screen.getByText('Urology · 07:30–15:30')).toBeInTheDocument();
  });

  it('lists the block holders with days below 70%, worst first, and none when all are above', () => {
    const used = (date: string, utilization: number, surgeon: string) => ({
      ...CELL, date, surgeon, utilization, statusTier: utilization < 70 ? 'warning' as const : 'info' as const,
      statusLabel: utilization < 70 ? 'Underutilized' : 'On track',
    });
    const days = [...CALENDAR.days, { date: '2026-06-02', label: 'Jun 2', weekday: 'Tue' }];
    const rows = [
      { room: 'OR 1', cells: [used('2026-06-01', 66, 'Dr A'), used('2026-06-02', 80, 'Dr A')] },
      { room: 'OR 2', cells: [used('2026-06-01', 61, 'Dr B'), used('2026-06-02', 55, 'Dr B')] },
      { room: 'OR 3', cells: [used('2026-06-01', 90, 'Dr C'), used('2026-06-02', 75, 'Dr C')] },
    ];
    const { unmount } = render(<BlockSchedule metrics={METRICS} calendar={{ ...CALENDAR, days, rows }} />);
    expect(screen.getByText('2 block holders have days below 70% used')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items[0]).toContain('OR 2');
    expect(items[0]).toContain('2 of 2 recorded days below 70% · lowest 55% on Tue Jun 2');
    expect(items[1]).toContain('1 of 2 recorded days below 70% · lowest 66% on Mon Jun 1');
    expect(text()).not.toContain('Dr C · 07:30–15:30 0 of');
    unmount();
    render(<BlockSchedule metrics={METRICS} calendar={{ ...CALENDAR, days, rows: [rows[2]] }} />);
    expect(screen.queryByText('Blocks to review')).not.toBeInTheDocument();
  });
});
