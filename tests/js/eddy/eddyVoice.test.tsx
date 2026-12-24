import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { markdownToSpoken } from '@/features/eddy/eddyVoice';
import { EddyLauncher } from '@/Components/Eddy/EddyLauncher';
import { useEddyStore } from '@/stores/eddyStore';

describe('eddyVoice', () => {
  it('converts Markdown tables, code blocks, and links into calm spoken prose', () => {
    const md = [
      '### Shift Summary',
      '- **Net Beds:** `-4`',
      '- See [Runbook](https://zephyrus.acumenus.net/docs)',
      '```json\n{"a":1}\n```',
    ].join('\n');

    const spoken = markdownToSpoken(md);
    expect(spoken).toContain('Shift Summary');
    expect(spoken).toContain('Net Beds: -4');
    expect(spoken).toContain('Runbook');
    expect(spoken).not.toContain('https://');
    expect(spoken).not.toContain('```');
  });
});

describe('EddyLauncher proactive indicators', () => {
  beforeEach(() => {
    useEddyStore.setState({ shiftTasks: [], waitingOn: [], timers: [] });
  });

  it('displays active countdown timer pill and open shift badge', () => {
    useEddyStore.getState().addShiftTask('Check 3W CT reads');
    useEddyStore.getState().addTimer('Huddle check', 180);

    const { getByLabelText, container } = render(<EddyLauncher />);
    expect(getByLabelText('Ask Eddy')).toBeTruthy();
    expect(getByLabelText(/Active shift timer/i)).toBeTruthy();
    expect(getByLabelText('1 open shift items')).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/\bbg-white\b/);
    expect(container.innerHTML).not.toMatch(/\bbg-gray-/);
  });
});
