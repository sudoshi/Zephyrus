import React, { type ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Triage from '@/Pages/ED/Operations/Triage';
import Treatment from '@/Pages/ED/Operations/Treatment';
import OperationsResources from '@/Pages/ED/Operations/Resources';
import PredictedResources from '@/Pages/ED/Predictions/Resources';

vi.mock('@inertiajs/react', () => ({
  Head: () => null,
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
  router: { reload: vi.fn(), on: () => () => {} },
}));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({ default: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/Components/Common/PageContentLayout', () => ({
  default: ({ title, headerContent, children }: { title: string; headerContent?: ReactNode; children: ReactNode }) => (
    <><h1>{title}</h1>{headerContent}{children}</>
  ),
}));
vi.mock('@/Components/Dashboard/Charts/BarChart', () => ({ default: () => <div>Chart</div> }));
vi.mock('@iconify/react', () => ({ Icon: () => <span aria-hidden="true" /> }));

const visit = {
  id: 'V0042', patientRef: 'sim-42', esi: null, esiLabel: 'No ESI recorded', chiefComplaint: null, triageRoom: null,
  arrivedAt: '2026-12-23T11:00:00Z', waitMinutes: 25, status: 'Awaiting Triage', statusTone: 'critical', overTarget: true,
};
const triage = {
  kpis: { inQueue: 1, highAcuity: 0, withoutEsi: 1, longestWaitMinutes: 25, medianDoorToTriage: null, overTarget: 1 },
  esiBreakdown: [], longestWaits: [visit], queue: [visit], simulatedFields: [] as string[],
};
const treatmentRow = {
  id: 'V0042', edVisitId: 42, patientRef: 'sim-42', room: null, chiefComplaint: null, esiLevel: null, treatmentMinutes: 10,
  losMinutes: 40, dispositionMinutes: null, status: 'In Treatment', statusTone: 'info', provider: null, nurse: null, pendingOrders: null,
};

describe('ED boards show only recorded evidence', () => {
  it('triage identifies the visit and leaves unrecorded cells explicit', () => {
    render(<Triage {...triage} />);
    const row = within(screen.getAllByRole('row')[1]);
    expect(row.getByText('Visit V0042')).toBeInTheDocument();
    expect(row.getByText('No ESI recorded')).toBeInTheDocument();
    expect(row.getAllByText('Not recorded')).toHaveLength(2);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('triage does not score a missing median as on target', () => {
    render(<Triage {...triage} />);
    expect(screen.getByText('No triaged arrivals in 24 h')).toBeInTheDocument();
    expect(screen.getByText(/1 without an ESI/)).toBeInTheDocument();
  });

  it('names simulated fields when the server filled them in', () => {
    render(<Triage {...triage} simulatedFields={['chief complaint', 'room']} />);
    expect(screen.getByRole('note')).toHaveTextContent('Simulated for demonstration: chief complaint, room.');
  });

  it('triage opens on the patients still waiting and counts each view', () => {
    const seen = { ...visit, id: 'V0043', status: 'In Treatment', statusTone: 'success', overTarget: false };
    render(<Triage {...triage} queue={[visit, seen]} />);
    expect(screen.getByRole('button', { name: 'Waiting (1)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'In treatment (1)' }));
    expect(within(screen.getAllByRole('row')[1]).getByText('Visit V0043')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All (2)' }));
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('triage opens on everyone when nobody is waiting', () => {
    render(<Triage {...triage} queue={[{ ...visit, status: 'In Treatment' }]} />);
    expect(screen.getByRole('button', { name: 'All (1)' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('treatment separates unrecorded orders from no orders', () => {
    const { rerender } = render(<Treatment board={[treatmentRow]} simulatedFields={[]} />);
    const row = () => within(screen.getAllByRole('row')[1]);
    expect(row().getByText('V0042')).toBeInTheDocument();
    expect(row().getByText('No ESI')).toBeInTheDocument();
    expect(row().getAllByText('Not recorded')).toHaveLength(3);
    rerender(<Treatment board={[{ ...treatmentRow, pendingOrders: [] }]} simulatedFields={['pending orders']} />);
    expect(row().getByText('None')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('pending orders');
  });

  it('operations resources reports missing staffing as unknown and dates the census', () => {
    render(<OperationsResources
      summary={{
        occupancy: { value: 95, occupied: 38, total: 40, status: 'critical' }, nurseCoverage: null, equipmentUtilization: null,
        availableBeds: { value: 0, cleaning: 1, blocked: 1, status: 'critical' }, boarding: { value: 0, status: 'success' },
      }}
      resources={[{ id: 'room-ed', name: 'ED beds', category: 'Rooms', icon: 'x', total: 40, inUse: 38, available: 2, utilization: 95, status: 'critical' }]}
      capacityChart={{ labels: ['Beds'], capacity: [40], demand: [38] }} observedAt="2026-12-23T11:40:00Z"
    />);
    expect(screen.getByText('No staffing plan is recorded for this shift')).toBeInTheDocument();
    expect(screen.queryByText('Equipment In Use')).not.toBeInTheDocument();
    expect(screen.getByText(/^Census observed/)).toBeInTheDocument();
  });

  const slot = {
    hour: '14:00', predictedArrivals: 7, weightedDemand: 16, requiredNurses: 6, requiredProviders: 3, requiredBeds: 11,
    availableNurses: null, availableProviders: null, availableBeds: 40, status: 'unknown',
  };
  const kpis = { peakArrivals: { value: 7, hour: '14:00' }, nurseGap: { value: null, hour: '14:00' }, bedPressure: { value: 28 }, highAcuityShare: { value: 20 } };

  it('predicted resources never claims a roster covers hours it cannot see', () => {
    render(<PredictedResources kpis={kpis} forecast={[slot]} recommendations={[]} acuityMix={[]} staffingRecorded={false} arrivalsRecorded />);
    expect(screen.getByRole('note')).toHaveTextContent(/no ED staffing plan is recorded/i);
    expect(screen.queryByText(/roster covers|fully covered|understaffed/i)).not.toBeInTheDocument();
    expect(screen.getByText('Not compared')).toBeInTheDocument();
  });

  it('predicted resources shows no demonstration forecast when the payload is missing', () => {
    render(<PredictedResources />);
    expect(screen.getByRole('alert')).toHaveTextContent('Resource forecast unavailable');
    expect(screen.queryByText(/add 2 nurses/i)).not.toBeInTheDocument();
  });

  it('treatment opens on patients with a disposition or a fresh blocker, and counts each view', () => {
    const axis = (state: string, status = 'fresh') => ({ label: 'Lab', state, pendingCount: 1, oldestAgeMinutes: 5, drillHref: null, freshness: { status } });
    const boarding = { ...treatmentRow, id: 'V0050', edVisitId: 50, status: 'Boarding', statusTone: 'critical' };
    const blocked = { ...treatmentRow, id: 'V0051', edVisitId: 51, lab: axis('blocked') };
    const staleBlock = { ...treatmentRow, id: 'V0052', edVisitId: 52, lab: axis('blocked', 'stale') };
    render(<Treatment board={[treatmentRow, boarding, blocked, staleBlock]} simulatedFields={[]} />);
    expect(screen.getByRole('button', { name: 'Needs action (2)' })).toHaveAttribute('aria-pressed', 'true');
    const shown = screen.getAllByRole('row').slice(1).map((row) => row.textContent ?? '');
    expect(shown).toHaveLength(2);
    expect(shown[0]).toContain('V0050');
    expect(shown[1]).toContain('V0051');
    fireEvent.click(screen.getByRole('button', { name: 'No blocker (2)' }));
    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'All (4)' }));
    expect(screen.getAllByRole('row')).toHaveLength(5);
  });
});
