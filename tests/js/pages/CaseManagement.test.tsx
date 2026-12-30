import { fireEvent, render, screen, within } from '@testing-library/react';
import { router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import CaseManagement from '@/Pages/Operations/CaseManagement';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

const source = {
  key: 'prod.or_cases', label: 'Operating room record', status: 'stale', synthetic: true,
  generated_at: '2026-12-23T12:00:00Z', last_observed_at: '2026-12-20T18:00:00Z', age_minutes: 3960,
  expected_cadence_minutes: 15, stale_after_minutes: 60, message: 'Operating room record is stale.',
};
const row = (id: number, phase: string, resourceStatus: string) => ({
  id, patient: `Case ${id}`, type: 'Knee arthroscopy', specialty: 'Orthopedics',
  status: resourceStatus === 'Delayed' ? 'Delayed' : 'In Progress', phase, location: 'OR 1',
  startTime: '08:00', expectedDuration: 90, provider: 'Dr Recorded', resourceStatus, journey: 50,
  staff: [{ name: 'Dr Recorded', role: 'Surgeon' }], resources: [{ name: 'OR 1', status: 'onTime' }],
  bloodBankGate: null, frozenSectionTimer: null,
});
const board = {
  procedures: [row(41, 'Procedure', 'On Time'), row(42, 'Procedure', 'Delayed'), row(43, 'Pre-Op', 'On Time'), row(44, 'Pre-Op', 'On Time')],
  specialties: { Orthopedics: { color: 'green', count: 4, onTime: 3, delayed: 1 } },
  locations: { 'Main OR': { total: 8, inUse: 1 }, Endoscopy: { total: 2, inUse: 1 } },
  stats: { totalPatients: 4, inProgress: 1, delayed: 1, completed: 0, preOp: 2 },
  source, operatingDay: '2026-12-20',
};
// Clinical and performance statements the source has never recorded.
const INVENTED = /Blood Loss|Vitals|Minimal|Stable|Consent|Verified|Ready for MD|Chris|MD15|24\/28|15\/20|PACU|08:26|real-time/i;

describe('Case management', () => {
  it('reports a missing payload as unavailable, with a retry and no sample cases', () => {
    render(<CaseManagement />);
    expect(screen.getByRole('alert')).toHaveTextContent('Case board unavailable');
    expect(screen.queryByText(/Case & Procedure/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(router.reload).toHaveBeenCalled();
  });

  it('keeps an empty operating day distinct from a missing payload', () => {
    render(<CaseManagement {...board} procedures={[]} operatingDay={null} source={{ ...source, status: 'missing', last_observed_at: null, age_minutes: null }} />);
    expect(screen.getByText('No surgical cases in this snapshot.')).toBeVisible();
    expect(screen.queryByText('Case board unavailable')).toBeNull();
  });

  it('labels the simulation, dates it, and derives every measure from the rows', () => {
    const { container } = render(<CaseManagement {...board} />);
    expect(screen.getByText(/Simulation · Seeded operating day Dec 20, 2026/)).toBeVisible();
    expect(screen.getByText('Synthetic')).toBeVisible();
    expect(screen.getByText('3 of 4 cases without a delay flag')).toBeVisible();
    expect(screen.getByText('2 of 10 rooms')).toBeVisible();
    expect(container).not.toHaveTextContent(INVENTED);
  });

  it('opens detail from the keyboard with recorded fields only and no inert actions', () => {
    render(<CaseManagement {...board} />);
    const opener = screen.getByRole('button', { name: /Case 41/ });
    expect(opener).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: /Simulation · Case 41/ });
    expect(within(dialog).getByText('Dr Recorded')).toBeVisible();
    expect(within(dialog).getByText('Knee arthroscopy')).toBeVisible();
    expect(dialog).not.toHaveTextContent(INVENTED);
    expect(within(dialog).queryByRole('button', { name: /Cancel Procedure|Safety Note|Barrier|Additional/ })).toBeNull();
  });

  it('opens on the cases in a room, counts each phase and exposes the filter state', () => {
    render(<CaseManagement {...board} />);
    expect(screen.getByRole('button', { name: 'In room (2)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Case 43/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not yet in room (2)' }));
    expect(screen.getByRole('button', { name: 'Not yet in room (2)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Case 41/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Out of room (0)' }));
    expect(screen.getByText('No cases in this phase.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'All (4)' }));
    expect(screen.getByRole('button', { name: /Case 43/ })).toBeVisible();
  });

  it('opens on the whole day when no case is in a room', () => {
    render(<CaseManagement {...board} procedures={[row(43, 'Pre-Op', 'On Time')]} />);
    expect(screen.getByRole('button', { name: 'All (1)' })).toHaveAttribute('aria-pressed', 'true');
  });
});
