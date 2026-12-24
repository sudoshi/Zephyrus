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

  it('filters the grid while retaining board totals, labels detail and requests a fresh snapshot', () => {
    const rooms = [{ number: 7, status: 'available' }, { number: 8, status: 'turnover', turnoverTime: 10 }];
    render(<RoomStatus roomStatus={{ rooms }} />);
    expect(screen.getByText(/Simulation · Seeded/)).toBeVisible();
    const filter = screen.getByRole('combobox', { name: 'Room status' });
    fireEvent.change(filter, { target: { value: 'available' } });
    expect(screen.queryByText('Room 8')).toBeNull();
    expect(screen.getByText(/1 available across all 2 rooms/)).toBeVisible();
    fireEvent.change(filter, { target: { value: 'delayed' } });
    expect(screen.getByText('No rooms match this status.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(router.reload).toHaveBeenCalledWith(expect.objectContaining({ only: ['roomStatus'] }));
    expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
    fireEvent.change(filter, { target: { value: 'all' } });
    fireEvent.click(screen.getByRole('button', { name: /Room 7/ }));
    expect(screen.getByText('Simulation · Room details')).toBeVisible();
  });
});
