import React, { type ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceHuddle from '@/Pages/RTDC/ServiceHuddle';

vi.mock('@inertiajs/react', () => ({ router: { reload: vi.fn(), on: () => () => {} } }));
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));
vi.mock('@iconify/react', () => ({ Icon: () => <span aria-hidden="true" /> }));

const patient = {
  id: 7, label: 'Encounter 7', room: '5E-12', unit: '5 East', admitDate: '2026-12-20T12:00:00Z', acuityTier: 4, status: 'Critical',
  service: null, primaryTeam: null, consultingServices: null, assignedNurse: null,
  dischargePlan: { estimatedDischargeDate: '2026-12-25T12:00:00Z', basis: 'typical stay' },
};
const metrics = {
  unitMetrics: { occupancy: 80, availableBeds: 6, pendingAdmissions: 2, expectedDischarges: 3 },
  careSetting: { higherCareUnit: 0, isolationCapableBed: 1 },
  acuityStatus: { critical: 1, guarded: 0, stable: 0, total: 1 },
};

describe('Service Huddle', () => {
  beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-23T12:00:00Z'), toFake: ['Date'] }); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows the encounter, tier and stay without identity, vitals or a diagnosis', () => {
    render(<ServiceHuddle patients={[patient]} metrics={metrics} simulatedFields={[]} />);
    const row = within(screen.getAllByRole('row')[1]);
    expect(row.getByText('Encounter 7')).toBeInTheDocument();
    expect(row.getByText('Critical')).toBeInTheDocument();
    expect(row.getByText('Acuity tier 4')).toBeInTheDocument();
    expect(row.getByText('Day 4 of 5 expected')).toBeInTheDocument();
    expect(row.getByText(/typical stay/)).toBeInTheDocument();
    expect(row.getByText('Not recorded')).toBeInTheDocument();
    expect(screen.queryByText(/MRN|Age:|RA$|Heart Failure/)).not.toBeInTheDocument();
  });

  it('offers no edit that would be lost on reload', () => {
    render(<ServiceHuddle patients={[patient]} metrics={metrics} simulatedFields={[]} />);
    expect(screen.queryByRole('button', { name: /status update|view journey/i })).not.toBeInTheDocument();
  });

  it('hides the service filter when no service line is known, and names simulated fields', () => {
    const { rerender } = render(<ServiceHuddle patients={[patient]} metrics={metrics} simulatedFields={[]} />);
    expect(screen.queryByLabelText('Filter by service')).not.toBeInTheDocument();
    rerender(<ServiceHuddle patients={[{ ...patient, service: 'Cardiology', primaryTeam: 'Team A', consultingServices: ['Nutrition'], assignedNurse: 'RN 1' }]} metrics={metrics} simulatedFields={['service line', 'care team']} />);
    expect(screen.getByLabelText('Filter by service')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('service line, care team');
  });

  it('separates an empty roster from a missing payload', () => {
    const { rerender } = render(<ServiceHuddle patients={[]} metrics={metrics} simulatedFields={[]} />);
    expect(screen.getByText('No active inpatient encounters.')).toBeInTheDocument();
    rerender(<ServiceHuddle />);
    expect(screen.getByRole('alert')).toHaveTextContent('Service huddle unavailable');
  });
});
