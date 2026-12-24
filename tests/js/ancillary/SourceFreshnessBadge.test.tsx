import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { SourceFreshnessBadge } from '@/Components/Ancillary/SourceFreshnessBadge';

const fresh = { status: 'fresh', asOf: '2026-12-23T12:02:00Z', lagMinutes: 2, sourceCutoffAt: '2026-12-23T12:00:00Z', sourceLabel: 'Lab feed', explanation: null } as const;

function Board({ load }: { load: () => Promise<number> }) {
  const { data } = useQuery({ queryKey: ['board'], queryFn: load, initialData: 7, staleTime: Infinity });
  return <><p>Open orders {data}</p><SourceFreshnessBadge value={fresh} /></>;
}

describe('SourceFreshnessBadge', () => {
  it('stops saying Fresh while the last refresh failed, and recovers', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(9);
    render(<QueryClientProvider client={client}><Board load={load} /></QueryClientProvider>);
    expect(screen.getByRole('status')).toHaveTextContent('Fresh· 2 min lag');

    await act(() => client.refetchQueries());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Refresh failed· figures from \d/));
    expect(screen.getByText('Open orders 7')).toBeInTheDocument();

    await act(() => client.refetchQueries());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Fresh· 2 min lag'));
    expect(screen.getByText('Open orders 9')).toBeInTheDocument();
  });

  it('works without a query client', () => {
    render(<SourceFreshnessBadge value={fresh} />);
    expect(screen.getByRole('status')).toHaveTextContent('Fresh');
  });
});
