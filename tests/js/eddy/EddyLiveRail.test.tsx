import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { EddyLiveRail } from '@/Components/Eddy/EddyLiveRail';
import { useEddyStore } from '@/stores/eddyStore';

vi.mock('@/features/eddy/api', () => ({
  fetchEddyRail: vi.fn().mockResolvedValue({
    generated_at: '2026-12-24T12:00:00Z',
    surface: 'rtdc',
    capacity: { net_beds: -6, ed_boarders: 4, blocked_beds: 3, risk_score: 72 },
    source_freshness: { status: 'success', census_lag_minutes: 8 },
    sources: [{ label: 'Census', status: 'live', detail: '8m ago' }],
    findings: [],
    pending_approvals: [
      {
        approval_uuid: 'app-9',
        action_type: 'flag_barrier',
        title: 'CT reads holding 3W discharges',
        tier: 'T1',
        risk: 'low',
        version: 2,
      },
    ],
  }),
  approveEddyDraft: vi.fn().mockResolvedValue({
    action_uuid: 'act-9',
    approval_id: 9,
    approval_uuid: 'app-9',
    action_type: 'flag_barrier',
    tier: 'T1',
    risk: 'low',
    version: 2,
    status: 'approved',
    approved: true,
  }),
}));
import { approveEddyDraft } from '@/features/eddy/api';

describe('EddyLiveRail', () => {
  beforeEach(() => {
    useEddyStore.setState({ shiftTasks: [], waitingOn: [], timers: [] });
    vi.clearAllMocks();
  });

  it('renders live capacity pulse, source badges, pending approvals, and supports atomic approve + huddle prep', async () => {
    const onRunPrompt = vi.fn();
    const onRunHuddlePrep = vi.fn();

    const { getByText, container } = render(
      <EddyLiveRail surface="rtdc" onRunPrompt={onRunPrompt} onRunHuddlePrep={onRunHuddlePrep} />,
    );

    await waitFor(() => expect(getByText('-6')).toBeTruthy());
    expect(getByText('72/100')).toBeTruthy();
    expect(getByText(/Census · 8m ago/)).toBeTruthy();
    expect(getByText('CT reads holding 3W discharges')).toBeTruthy();
    expect(getByText('v2')).toBeTruthy();

    fireEvent.click(getByText('Approve'));
    await waitFor(() => expect(approveEddyDraft).toHaveBeenCalledWith('app-9', 2));

    fireEvent.click(getByText('Huddle Prep'));
    expect(onRunHuddlePrep).toHaveBeenCalledTimes(1);

    expect(container.innerHTML).not.toMatch(/\bbg-white\b/);
    expect(container.innerHTML).not.toMatch(/\bbg-gray-/);
  });
});
