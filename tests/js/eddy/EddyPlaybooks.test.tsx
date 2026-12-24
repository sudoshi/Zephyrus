import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { EddyOpsToolsTab } from '@/Components/Eddy/EddyOpsToolsTab';
import { useEddyStore } from '@/stores/eddyStore';

describe('EddyOpsToolsTab Shift Playbooks', () => {
  beforeEach(() => {
    useEddyStore.setState({ shiftTasks: [], waitingOn: [], timers: [] });
  });

  it('requires explicit confirmation before running a shift playbook', () => {
    const onRunPlaybook = vi.fn();
    const { getAllByText, getByText, container } = render(
      <EddyOpsToolsTab onRunPlaybook={onRunPlaybook} />,
    );

    // First click reveals confirmation steps without executing.
    fireEvent.click(getAllByText('Run')[0]);
    expect(onRunPlaybook).not.toHaveBeenCalled();
    expect(getByText(/Confirm playbook steps/i)).toBeTruthy();

    // Explicit confirm runs the playbook.
    fireEvent.click(getByText('Confirm & Run'));
    expect(onRunPlaybook).toHaveBeenCalledTimes(1);
    expect(onRunPlaybook.mock.calls[0][0].id).toBe('morning_huddle');

    expect(container.innerHTML).not.toMatch(/\bbg-white\b/);
    expect(container.innerHTML).not.toMatch(/\bbg-gray-/);
  });
});
