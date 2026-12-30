import React, { type ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DischargePriorities from '@/Pages/RTDC/DischargePriorities';

vi.mock('@inertiajs/react', () => ({ Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>, router: { visit: vi.fn(), reload: vi.fn(), on: () => () => {} } }));
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => (
    <main><h1>{title}</h1><p>{subtitle}</p>{children}</main>
  ),
}));
vi.mock('@iconify/react', () => ({ Icon: () => <span aria-hidden="true" /> }));

const patient = {
  id: 42, label: 'Encounter 42', hospital: 'Summit Regional', unit: '5 East', service: 'Internal Medicine', los: 5,
  expectedLos: 4, unitCapacity: null, improvement: 'Rapid', risk: 'Low', priority: 1, readiness: [],
};
const payload = {
  priority1: [patient], priority2: [], priority3: [], priority4: [], totals: { 1: 25, 2: 0, 3: 0, 4: 0 },
  hospitals: ['Summit Regional'], services: ['Internal Medicine', 'Cardiology'], units: ['5 East'],
};

describe('Discharge Priorities', () => {
  it('identifies a row by encounter and shows unknown capacity as not recorded', () => {
    render(<DischargePriorities {...payload} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Discharge Priorities' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Encounter 42' })).toBeInTheDocument();
    expect(screen.queryByText(/years/)).not.toBeInTheDocument();
    expect(screen.getByText('Unit capacity: Not recorded')).toBeInTheDocument();
  });

  it('says when a column shows only part of its tier', () => {
    render(<DischargePriorities {...payload} />);
    expect(screen.getByText('1 of 25 patients')).toBeInTheDocument();
  });

  it('describes the ranking as an estimate, not a clinical assessment', () => {
    render(<DischargePriorities {...payload} />);
    expect(screen.getByText(/estimated from length of stay, open barriers and acuity/i)).toBeInTheDocument();
    expect(screen.queryByText(/rapid improvement/i)).not.toBeInTheDocument();
  });

  it('separates an empty tier from a filter with no match', () => {
    render(<DischargePriorities {...payload} />);
    fireEvent.click(screen.getByRole('button', { name: /Priority 2/ }));
    expect(screen.getByText('No patients in this tier.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Priority 1/ }));
    fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'Cardiology' } });
    expect(screen.getByText('No listed patient matches these filters.')).toBeInTheDocument();
  });

  it('says when a link narrowed the board to one encounter, and offers the full board', () => {
    const { rerender } = render(<DischargePriorities {...payload} encounterId={42} />);
    expect(screen.getByRole('status')).toHaveTextContent('Showing encounter 42 only.');
    expect(screen.getByRole('link', { name: 'Show all encounters' })).toHaveAttribute('href', '/rtdc/predictions/discharge');

    rerender(<DischargePriorities {...payload} priority1={[]} encounterId={42} />);
    expect(screen.getByRole('status')).toHaveTextContent('Encounter 42 is not on the active inpatient list.');
  });

  it('links the transport that names this encounter, and the staffing of its unit', () => {
    const linked = { ...patient, transport: { status: 'arrived_pickup', href: '/transport/discharge?encounterId=42' }, staffingHref: '/staffing?unitId=5' };
    const { rerender } = render(<DischargePriorities {...payload} priority1={[linked]} />);
    expect(screen.getByRole('link', { name: 'Discharge transport: arrived pickup' })).toHaveAttribute('href', '/transport/discharge?encounterId=42');
    expect(screen.getByRole('link', { name: '5 East staffing' })).toHaveAttribute('href', '/staffing?unitId=5');

    rerender(<DischargePriorities {...payload} priority1={[{ ...linked, transport: null }]} />);
    expect(screen.queryByText(/transport/i)).not.toBeInTheDocument();
  });

  it('opens on the most urgent tier that has patients and states the stay in days', () => {
    render(<DischargePriorities {...payload} priority1={[]} priority3={[{ ...patient, id: 7, label: 'Encounter 7', los: 9, expectedLos: 4 }]} totals={{ 1: 0, 2: 0, 3: 1, 4: 0 }} />);
    expect(screen.getByRole('button', { name: /Priority 3/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Day 9 of 4 expected · 5 days over')).toBeInTheDocument();
  });

  it('folds axes no source reports on into one line', () => {
    const axis = (key: string, label: string, status: string, fresh: string) => ({
      key, label, status, pendingCount: status === 'pending' ? 2 : 0, oldestAgeMinutes: status === 'pending' ? 45 : null,
      freshness: { status: fresh }, drillHref: null,
    });
    const withAxes = { ...patient, readiness: [axis('imaging', 'Imaging', 'unknown', 'stale'), axis('lab', 'Lab', 'pending', 'fresh'), axis('rx', 'Pharmacy', 'not_applicable', 'fresh')] };
    render(<DischargePriorities {...payload} priority1={[withAxes]} />);
    expect(screen.getByText('Not applicable: Pharmacy')).toBeInTheDocument();
    // A stale source is shown, not folded away: it is something to act on.
    expect(screen.getByText('Imaging')).toBeInTheDocument();
    expect(screen.getByText('Lab')).toBeInTheDocument();
  });

  it('reports a missing payload as unavailable', () => {
    render(<DischargePriorities />);
    expect(screen.getByRole('alert')).toHaveTextContent('Discharge priorities unavailable');
  });
});
