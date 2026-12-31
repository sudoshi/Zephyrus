import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmptyTransportState, TransportRequestRow } from '@/Pages/Transport/components';
import type { TransportRequest } from '@/features/transport/types';

const request: TransportRequest = {
  transport_request_id: 12,
  request_uuid: 'request-12',
  request_type: 'inpatient',
  priority: 'urgent',
  status: 'assigned',
  patient_ref: 'SYN-TX-12',
  encounter_ref: 'SYN-ENC-12',
  origin: 'Medical ICU',
  destination: 'CT Scanner 2',
  transport_mode: 'stretcher',
  clinical_service: 'Critical Care',
  requested_by: 'operations-demo',
  requested_at: '2026-07-09T18:00:00Z',
  needed_at: '2026-07-09T18:30:00Z',
  assigned_at: '2026-07-09T18:05:00Z',
  dispatched_at: null,
  completed_at: null,
  assigned_team: 'Patient Transport',
  assigned_vendor: null,
  external_system: 'synthetic-operations-scenario',
  external_id: 'transport-12',
  segments: [],
  risk_flags: [],
  handoff: {},
  handoff_required: true,
  handoff_evidence: null,
  active_assignment: {
    assignment_uuid: 'assignment-12',
    resource_key: 'porter_pool',
    resource_type: 'team',
    resource_name: 'Patient Transport',
    capacity_units: 1,
    reserved_from: '2026-07-09T18:05:00Z',
  },
  lifecycle_version: 2,
  allowed_transitions: ['dispatched', 'escalated', 'canceled', 'failed'],
  permissions: { can_assign: false, can_handoff: false },
  metadata: {},
  sla: {
    minutes_until_due: -61.516666666666666,
    at_risk: true,
    label: '61.516666666666666m overdue',
  },
};

describe('TransportRequestRow', () => {
  it('renders fractional SLA minutes as hours, minutes, and seconds', () => {
    render(<TransportRequestRow request={request} />);

    expect(screen.getByText('1 hr 1 min 31 sec overdue')).toBeInTheDocument();
    expect(screen.queryByText(/61\.516666/)).not.toBeInTheDocument();
  });

  it('offers the next step directly and keeps stopping outcomes behind a disclosure', () => {
    const onStatus = vi.fn();
    const { container } = render(<TransportRequestRow request={request} onStatus={onStatus} />);

    fireEvent.click(screen.getByRole('button', { name: 'Dispatch' }));
    expect(onStatus).toHaveBeenCalledWith(request, 'dispatched');

    const disclosure = container.querySelector('details');
    expect(disclosure).not.toBeNull();
    expect(disclosure).not.toHaveAttribute('open');
    expect(within(disclosure as HTMLElement).getByText('Stop or escalate')).toBeInTheDocument();
    const stopping = within(disclosure as HTMLElement).getAllByRole('button', { hidden: true }).map((button) => button.textContent?.trim());
    expect(stopping).toEqual(['Escalate…', 'Cancel request…', 'Mark failed…']);
    expect(within(disclosure as HTMLElement).queryByText('Dispatch')).toBeNull();
  });

  it('shows no disclosure when a request cannot be stopped', () => {
    const { container } = render(<TransportRequestRow request={{ ...request, allowed_transitions: ['completed'] }} onStatus={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Complete' })).toBeInTheDocument();
    expect(container.querySelector('details')).toBeNull();
  });
});

describe('EmptyTransportState', () => {
  it('offers a sample request only when the source is synthetic', () => {
    const { rerender } = render(<EmptyTransportState />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('New requests appear here as they are raised.')).toBeInTheDocument();
    rerender(<EmptyTransportState onCreate={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Create sample request (demo)' })).toBeInTheDocument();
  });
});
