import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), isAxiosError: () => false }));
vi.mock('axios', () => ({ default: http }));
vi.mock('@/Components/Dashboard/DashboardLayout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

import Analytics from '@/Pages/Analytics';

const metric = { label: 'House Occupancy', value: '86', unit: '%', status: 'warning', detail: 'From the latest census' };
const payload = (section: string, extra: Record<string, unknown> = {}) => ({
  data: { data: { section, generatedAtIso: '2026-12-23T12:00:00Z', metrics: [metric], sourceMap: [], ...extra } },
});
const invented = /ED admit-to-bed delay cluster|Transport handoff SLA drift|Decision Horizons|Legacy Surgical Pages|CommandCenterDataService/;

beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
});

describe('Operations analytics', () => {
  it('shows loading without any figure or queue item', () => {
    http.get.mockReturnValue(new Promise(() => undefined));
    render(<Analytics section="live" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading analytics');
    expect(screen.queryByText(invented)).toBeNull();
    expect(screen.queryByText('Action Queue')).toBeNull();
  });

  it('shows a failure with a retry that recovers', async () => {
    http.get.mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(payload('live', { actionQueue: [] }));
    render(<Analytics section="live" />);
    const alert = await screen.findByRole('alert');
    expect(screen.queryByText(invented)).toBeNull();

    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('House Occupancy')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('separates an empty queue from a section that has none', async () => {
    http.get.mockResolvedValue(payload('live', { actionQueue: [] }));
    const { unmount } = render(<Analytics section="live" />);
    expect(await screen.findByText(/No action items were returned/)).toBeVisible();
    unmount();

    http.get.mockResolvedValue(payload('retrospective'));
    render(<Analytics section="retrospective" />);
    expect(await screen.findByText(/does not provide an action queue/)).toBeVisible();
    expect(screen.queryByText(invented)).toBeNull();
  });

  it('shows a metric without a value as no data, not as zero or null', async () => {
    http.get.mockResolvedValue(payload('retrospective', {
      metrics: [{ label: 'Door to Provider', value: null, unit: 'min', status: 'neutral', detail: 'No visit has a provider-seen time' }],
    }));
    render(<Analytics section="retrospective" />);
    const tile = (await screen.findByText('Door to Provider')).closest('div.rounded-lg');
    expect(tile).toHaveTextContent('No data');
    expect(tile).not.toHaveTextContent(/null|0 sec|0 min/);
  });

  it('does not show the previous section while the next one loads', async () => {
    http.get.mockResolvedValueOnce(payload('live', { actionQueue: [] })).mockReturnValue(new Promise(() => undefined));
    const { rerender } = render(<Analytics section="live" />);
    await screen.findByText('House Occupancy');
    rerender(<Analytics section="predictive" />);
    await waitFor(() => expect(screen.queryByText('House Occupancy')).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Loading analytics');
  });

  it('does not describe a refresh that does not happen', async () => {
    http.get.mockResolvedValue(payload('hub', { actionQueue: [] }));
    render(<Analytics section="hub" />);
    await screen.findByText('House Occupancy');
    expect(document.body.textContent).not.toMatch(/45 sec|live refresh|real-time|event stream|hourly refresh/i);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2));
  });

  it('labels the fixed value of a rule as a weight and invents no owner', async () => {
    http.get.mockResolvedValue(payload('opportunities', {
      actionQueue: [],
      recommendations: [{
        recommendationUuid: 'r1', title: 'Open beds', rationale: 'x', confidence: 0.91, riskLevel: 'high', status: 'approved',
        evidence: {}, actions: [{ actionId: 4, status: 'approved', payload: {}, approvals: [] }],
      }],
      recommendationSummary: { total: 1, pendingApprovals: 0, critical: 0, high: 1 },
    }));
    render(<Analytics section="opportunities" />);
    expect(await screen.findByText('Rule weight 91%')).toBeVisible();
    expect(screen.getByText(/not a measured probability/)).toBeVisible();
    expect(screen.queryByText(/Confidence \d+%/)).toBeNull();
    expect(screen.getByText('Owner not recorded')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  });

  it('says when a simulation baseline or an outcome change is not recorded', async () => {
    http.get.mockResolvedValue(payload('workbench', {
      simulation: {
        run: {}, baseline: {}, summary: {},
        scenarios: [{ scenarioId: 1, scenarioUuid: 's1', key: 'no_action', title: 'No action', assumption: 'x', netBedForecast: 2, riskScore: 10 }],
      },
      impact: {
        summary: {}, cards: [],
        interventions: [{ interventionUuid: 'i1', title: 'Earlier rounds', type: 'pdsa', metrics: [{ label: 'Net beds', unit: 'beds', isPrimary: true }] }],
      },
    }));
    render(<Analytics section="workbench" />);
    expect((await screen.findByText('Current net beds')).parentElement).toHaveTextContent('Not recorded');
    expect(screen.getByText('best risk not recorded')).toBeVisible();
    expect(screen.getByText('Net beds', { selector: 'span.text-healthcare-text-secondary' }).nextElementSibling).toHaveTextContent('Not recorded');
  });
});
