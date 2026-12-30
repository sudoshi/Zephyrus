// tests/js/cockpit/ActionInboxModal.test.tsx
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ActionInboxModal } from '@/Components/cockpit/ActionInboxModal';

const mockInbox = vi.fn();
const mockMutate = vi.fn();

vi.mock('@/features/ops/hooks', () => ({
  useAgentInbox: () => mockInbox(),
  useDecideApproval: () => ({ mutate: mockMutate, isPending: false, isError: false, error: null }),
}));

vi.mock('@inertiajs/react', () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

const inboxData = {
  summary: { pendingApprovals: 1, activeActions: 1, approvedActions: 0, assignedActions: 0, executingActions: 0, overdueActions: 0 },
  approvals: [{
    approvalId: 42,
    status: 'pending',
    reason: null,
    action: { actionId: 7, type: 'propose_surge_plan', status: 'draft', ownerName: null, recommendation: { title: 'Open the surge unit', riskLevel: 'critical' } },
  }],
  actions: [{ actionId: 7, type: 'propose_surge_plan', status: 'approved', ownerName: null, isOverdue: false, recommendation: { title: 'Open the surge unit', riskLevel: 'critical' } }],
};

describe('ActionInboxModal', () => {
  beforeEach(() => {
    mockMutate.mockClear();
    mockInbox.mockReturnValue({ data: inboxData, isLoading: false });
  });

  it('renders nothing when closed', () => {
    render(<ActionInboxModal open={false} onClose={() => {}} />);
    expect(screen.queryByTestId('cockpit-action-inbox')).toBeNull();
  });

  it('shows risk in words, shows evidence before any decision, and decides through the FSM endpoint', () => {
    render(<ActionInboxModal open onClose={() => {}} />);

    expect(screen.getByText('Open the surge unit')).toBeInTheDocument();
    // Risk is a glyph plus a word, never colour alone.
    expect(screen.getByText('Critical risk')).toBeInTheDocument();
    expect(screen.getByText('Owner: not assigned')).toBeInTheDocument();

    // No one-click decision: Approve and Reject exist only after review.
    expect(screen.queryByRole('button', { name: /^Approve/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Review: Open the surge unit' }));
    expect(screen.getByText('Why')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve: Open the surge unit' }));
    expect(mockMutate).toHaveBeenCalledWith({ approvalId: 42, decision: 'approved', reason: undefined });

    // Rejecting asks for a reason first, then confirms.
    fireEvent.click(screen.getByRole('button', { name: 'Reject: Open the surge unit' }));
    fireEvent.change(screen.getByLabelText('Reason for rejecting (optional)'), { target: { value: 'Unit is not staffed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm reject: Open the surge unit' }));
    expect(mockMutate).toHaveBeenCalledWith({ approvalId: 42, decision: 'rejected', reason: 'Unit is not staffed' });
  });

  it('lists an action that is still waiting for its decision once, not twice', () => {
    render(<ActionInboxModal open onClose={() => {}} />);

    expect(screen.getAllByText('Open the surge unit')).toHaveLength(1);
    expect(screen.getByText('Nothing is in progress.')).toBeInTheDocument();
  });

  it('keeps the standalone agent inbox as a deep-link and closes on Escape', () => {
    const onClose = vi.fn();
    render(<ActionInboxModal open onClose={onClose} />);

    expect(screen.getByRole('link', { name: /decision queue page/i })).toHaveAttribute('href', '/ops/agent-inbox');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
