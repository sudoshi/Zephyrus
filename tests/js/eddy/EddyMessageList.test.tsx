import { describe, it, expect, beforeAll, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { EddyMessageList } from '@/Components/Eddy/EddyMessageList';
import type { EddyChatMessage } from '@/stores/eddyStore';

beforeAll(() => {
  // jsdom has no scrollIntoView; the list auto-scrolls on mount.
  Element.prototype.scrollIntoView = () => {};
});

describe('EddyMessageList', () => {
  it('renders the empty state with the advice-not-autopilot promise and starter prompts', () => {
    const onSelect = vi.fn();
    const { getByText } = render(<EddyMessageList messages={[]} isSending={false} surface="rtdc" onSelectPrompt={onSelect} />);
    expect(getByText(/Ask Eddy about this screen/i)).toBeTruthy();
    expect(getByText(/never take an action without your approval/i)).toBeTruthy();

    fireEvent.click(getByText(/Draft a 15-minute bed huddle brief/i));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders user and assistant turns with provider label, source pills, draft cards, and follow-ups', () => {
    const onSelect = vi.fn();
    const messages: EddyChatMessage[] = [
      { id: 'u1', role: 'user', content: 'what is the net bed need?' },
      {
        id: 'a1',
        role: 'assistant',
        content: 'Net bed need is 12.',
        provider: 'ollama',
        sources: [{ label: 'Census', status: 'live', detail: '5m ago' }],
        drafts: [{ kind: 'huddle_brief', subject: '10am Huddle', body: 'Net beds -12.' }],
        followUps: ['Check feed freshness'],
      },
    ];
    const { getByText } = render(<EddyMessageList messages={messages} isSending={false} onSelectPrompt={onSelect} />);
    expect(getByText('what is the net bed need?')).toBeTruthy();
    expect(getByText('Net bed need is 12.')).toBeTruthy();
    expect(getByText(/MedGemma · local/i)).toBeTruthy();
    expect(getByText(/Census · 5m ago/)).toBeTruthy();
    expect(getByText('10am Huddle')).toBeTruthy();

    fireEvent.click(getByText('Check feed freshness'));
    expect(onSelect).toHaveBeenCalledWith('Check feed freshness');
  });

  it('shows a fallback chip with a text label (status never by colour alone)', () => {
    const messages: EddyChatMessage[] = [
      { id: 'a1', role: 'assistant', content: 'Answered locally.', provider: 'ollama', fallbackReason: 'phi_detected' },
    ];
    const { getByText } = render(<EddyMessageList messages={messages} isSending={false} />);
    expect(getByText(/fell back · phi_detected/i)).toBeTruthy();
  });

  it('honours the design canon — no raw white/gray surfaces', () => {
    const messages: EddyChatMessage[] = [
      {
        id: 'a1',
        role: 'assistant',
        content: '### Heading\n\n| A | B |\n| --- | --- |\n| 1 | 2 |',
        provider: 'offline',
        sources: [{ label: 'Feeds', status: 'simulated', detail: '2 synthetic' }],
        drafts: [{ kind: 'shift_handoff', subject: 'SBAR', body: 'Status ok.' }],
      },
    ];
    const { container } = render(<EddyMessageList messages={messages} isSending={false} />);
    expect(container.innerHTML).not.toMatch(/\bbg-white\b/);
    expect(container.innerHTML).not.toMatch(/\bbg-gray-/);
  });
});
