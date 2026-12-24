import React, { type ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AncillaryServices from '@/Pages/RTDC/AncillaryServices';

const { chart, reload } = vi.hoisted(() => ({ chart: vi.fn(), reload: vi.fn() }));

vi.mock('@inertiajs/react', () => ({ router: { reload, on: () => () => {} } }));
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));
vi.mock('@/Components/Analytics/Common/TrendChart', () => ({
  default: (props: { data: unknown }) => { chart(props.data); return <div data-testid="trend-chart" />; },
}));
vi.mock('@iconify/react', () => ({ Icon: () => <span aria-hidden="true" /> }));

const trend = [
  { time: '2026-12-23T10:00:00Z', value: 70 },
  { time: '2026-12-23T11:00:00Z', value: 80 },
];
const units = [{ id: 7, name: 'NSICU', services: { lab: { value: 80, trend, drillHref: '/lab?unitId=7' }, dialysis: null } }];

describe('Ancillary Services evidence', () => {
  beforeEach(() => { chart.mockClear(); reload.mockClear(); });

  it('says that the wait times are simulated', () => {
    render(<AncillaryServices unitServices={units} simulated />);
    expect(screen.getByRole('note')).toHaveTextContent(/simulated/i);
    expect(screen.getByRole('note')).toHaveTextContent(/no ancillary wait-time source is connected/i);
  });

  it('charts the server trend and never generates another one', () => {
    const random = vi.spyOn(Math, 'random');
    render(<AncillaryServices unitServices={units} simulated />);
    fireEvent.click(screen.getByRole('button', { name: 'Show Trends' }));

    const dialog = within(screen.getByRole('dialog', { name: /wait time trends/i }));
    expect(chart).toHaveBeenLastCalledWith(trend);
    expect(dialog.getByText(/simulated/i)).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /last 7 days|last 30 days|export/i })).not.toBeInTheDocument();
    expect(dialog.queryByText(/utilization rate|last updated/i)).not.toBeInTheDocument();
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it('offers only services that have a series for the chosen unit', () => {
    render(<AncillaryServices unitServices={units} simulated />);
    fireEvent.click(screen.getByRole('button', { name: 'Show Trends' }));
    const options = within(screen.getByLabelText('Service')).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Lab']);
  });

  it('reports a missing payload as unavailable, not as a generated grid', () => {
    render(<AncillaryServices />);
    expect(screen.getByRole('alert')).toHaveTextContent('Ancillary services unavailable');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps an empty unit list distinct from a missing one', () => {
    render(<AncillaryServices unitServices={[]} simulated />);
    expect(screen.getByText('No inpatient units are configured.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
