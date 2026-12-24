import { act, render, screen, waitFor } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/Providers/HeroUIProvider';
import { useCommandCenterStore } from '@/stores/commandCenterStore';
import { useDutyStore } from '@/stores/dutyStore';
import { useEddyStore } from '@/stores/eddyStore';

const inertia = vi.hoisted(() => ({ props: {} as Record<string, unknown>, clearHistory: vi.fn() }));
vi.mock('@inertiajs/react', () => ({ usePage: () => inertia, router: { clearHistory: inertia.clearHistory } }));
vi.mock('@heroui/react', () => ({ HeroUIProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@tanstack/react-query-devtools', () => ({ ReactQueryDevtools: () => null }));
vi.mock('@/components/ui/Toast', () => ({ ToastProvider: () => null }));
vi.mock('@/Components/Eddy/EddyDock', () => ({ EddyDock: () => null }));

const fetchQueue = vi.fn();
function Queue() {
  const { data } = useQuery({ queryKey: ['queue'], queryFn: fetchQueue });
  return <p>{(data as string | undefined) ?? 'Loading'}</p>;
}

const show = (id: number | null) => {
  inertia.props = { auth: { user: id === null ? null : { id } } };
  return <Providers>{id === null ? <p>Sign in</p> : <Queue />}</Providers>;
};

describe('account boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchQueue.mockReset();
  });

  it('gives the next account none of the previous account state', async () => {
    fetchQueue.mockResolvedValueOnce('First account queue');
    const { rerender } = render(show(1));
    await screen.findByText('First account queue');
    act(() => {
      useEddyStore.getState().openWithPrefill('Patient question');
      useEddyStore.getState().pushUser('Patient question');
      useEddyStore.getState().setConversationId('conversation-1');
      useDutyStore.getState().setDuty(1, 'or_nurse');
      useCommandCenterStore.setState({ role: 'executive' });
    });

    rerender(show(null));
    expect(inertia.clearHistory).toHaveBeenCalledTimes(1);

    fetchQueue.mockReturnValueOnce(new Promise(() => {}));
    rerender(show(2));
    expect(screen.getByText('Loading')).toBeInTheDocument();
    expect(useEddyStore.getState()).toMatchObject({ isOpen: false, messages: [], conversationId: null, draft: null });
    expect(useDutyStore.getState()).toMatchObject({ userId: null, role: null });
    expect(sessionStorage.getItem('zephyrus.duty')).toBeNull();
    expect(useCommandCenterStore.getState().role).toBe('command');
  });

  it('drops a response that arrives after the account changed', async () => {
    let answer: (value: string) => void = () => {};
    fetchQueue.mockReturnValueOnce(new Promise<string>((resolve) => { answer = resolve; }));
    const { rerender } = render(show(1));
    await waitFor(() => expect(fetchQueue).toHaveBeenCalledTimes(1));

    fetchQueue.mockReturnValueOnce(new Promise(() => {}));
    rerender(show(2));
    await act(async () => answer('First account queue'));

    expect(screen.queryByText('First account queue')).not.toBeInTheDocument();
  });

  it('keeps state while the same account moves between pages', async () => {
    fetchQueue.mockResolvedValue('Queue');
    const { rerender } = render(show(1));
    await screen.findByText('Queue');
    rerender(show(1));

    expect(inertia.clearHistory).not.toHaveBeenCalled();
    expect(fetchQueue).toHaveBeenCalledTimes(1);
  });
});
