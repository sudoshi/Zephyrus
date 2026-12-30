import { fireEvent, render, screen } from '@testing-library/react';
import { router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import RoomStatus from '@/Pages/Operations/RoomStatus';

vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

describe('Room status simulation', () => {
  it.each([
    [null, 'Room status unavailable.'],
    [{ rooms: [] }, 'No rooms in this snapshot.'],
  ])('keeps absent and empty snapshots distinct and free of invented cases', (roomStatus, message) => {
    render(<RoomStatus roomStatus={roomStatus} />);
    expect(screen.getByText(message)).toBeVisible();
    expect(screen.queryByText(/Room 1|John Doe|occupancy/i)).toBeNull();
  });

  const rooms = [
    { number: 7, suiteName: 'GEN-OR-1', status: 'available' },
    { number: 8, suiteName: 'GEN-OR-2', status: 'turnover', turnoverTime: 10, nextCase: { startTime: '11:15', procedure: 'Hernia Repair' } },
    {
      number: 9, suiteName: 'CV-OR-1', status: 'delayed', delayMin: 25, timeRemaining: 0,
      currentCase: { patient: 'SIM100', procedure: 'Valve Repair', provider: 'Dr. A', startTime: '07:30', expectedEndTime: '09:30', expectedDuration: 120, elapsed: 145 },
    },
    {
      number: 10, suiteName: 'ORTHO-OR-1', status: 'in_progress', timeRemaining: 40,
      currentCase: { patient: 'SIM200', procedure: 'Knee Arthroscopy', provider: 'Dr. B', startTime: '09:00', expectedEndTime: '10:30', expectedDuration: 90, elapsed: 50 },
      nextCase: { startTime: '11:00', procedure: 'Hip Arthroplasty' },
    },
  ] as const;

  it('puts rooms running over first, folds rooms with no later case into one line and names rooms by suite', () => {
    render(<RoomStatus roomStatus={{ rooms: [...rooms] }} />);
    expect(screen.getByText(/Simulation · Seeded/)).toBeVisible();
    expect(screen.getByText(/2 in use · 1 open across all 4 rooms/)).toBeVisible();

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(headings.indexOf('Running over')).toBeLessThan(headings.indexOf('In progress'));
    expect(headings.indexOf('In progress')).toBeLessThan(headings.indexOf('Open rooms'));

    expect(screen.getByText('Running 25 min over')).toBeVisible();
    expect(screen.getByText('Valve Repair')).toBeVisible();
    expect(screen.getByText(/50 min of 1 hr 30 min scheduled · 40 min left · scheduled end 10:30/)).toBeVisible();
    expect(screen.getByText('Next 11:00 · Hip Arthroplasty')).toBeVisible();
    expect(screen.getByText('Turnover · next case in 10 min')).toBeVisible();
    expect(screen.getByText('No later case today (1):')).toBeVisible();
    expect(screen.getByText(/GEN-OR-1$/)).toBeVisible();
    // Nothing is invented for a case: no anaesthetist, nurse or equipment list.
    expect(screen.queryByText(/Scrub Nurse|Anesthesi|OR Table/i)).toBeNull();
  });

  it('filters the list while keeping the totals and requests a fresh snapshot', () => {
    render(<RoomStatus roomStatus={{ rooms: [...rooms] }} />);
    const filter = screen.getByRole('combobox', { name: 'Room status' });
    fireEvent.change(filter, { target: { value: 'available' } });
    expect(screen.queryByText('Valve Repair')).toBeNull();
    expect(screen.queryByText('GEN-OR-2')).toBeNull();
    expect(screen.getByText(/2 in use · 1 open across all 4 rooms/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(router.reload).toHaveBeenCalledWith(expect.objectContaining({ only: ['roomStatus'] }));
    expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
  });

  it('says so when no room matches the chosen status', () => {
    render(<RoomStatus roomStatus={{ rooms: [{ number: 7, status: 'available' }] }} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Room status' }), { target: { value: 'delayed' } });
    expect(screen.getByText('No rooms match this status.')).toBeVisible();
  });
});
