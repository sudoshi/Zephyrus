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

  it('says when a block has no recorded utilization', () => {
    render(<BlockSchedule metrics={METRICS} calendar={CALENDAR} />);
    expect(screen.getByText('Utilization not recorded')).toBeInTheDocument();
  });
});
