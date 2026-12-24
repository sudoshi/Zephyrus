import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import BedPlacement from '@/Pages/RTDC/BedPlacement';

vi.mock('axios');
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const mocked = vi.mocked(axios, true);

const REQUEST = { bed_request_id: 4, patient_ref: 'PT-4', source: 'ed', acuity_tier: 2, isolation_required: 'none', required_unit_type: 'any', status: 'pending' };
const RANKED = {
  recommendations: [{ bed_id: 11, bed_label: '5E-01', unit_id: 1, unit_name: '5 East', score: 9, breakdown: [], chips: [] }],
  runner_up_delta: null,
  excluded: [],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><BedPlacement /></QueryClientProvider>);
}

describe('BedPlacement', () => {
  beforeEach(() => vi.resetAllMocks());

  it('does not say there are no requests while loading', () => {
    mocked.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText('Loading pending requests…')).toBeInTheDocument();
    expect(screen.queryByText('No pending requests.')).not.toBeInTheDocument();
  });

  it('does not say there are no requests when the load fails', async () => {
    mocked.get.mockRejectedValue(new Error('offline'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Pending requests did not load');
    expect(screen.queryByText('No pending requests.')).not.toBeInTheDocument();
  });

  it('says there are no requests after an empty response', async () => {
    mocked.get.mockResolvedValue({ data: { data: [] } });
    renderPage();
    expect(await screen.findByText('No pending requests.')).toBeInTheDocument();
  });

  it('reports a failed recommendation load', async () => {
    mocked.get.mockImplementation((url: string) =>
      url.includes('/recommendations') ? Promise.reject(new Error('offline')) : Promise.resolve({ data: { data: [REQUEST] } }));
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    expect(await screen.findByText('Recommendations did not load')).toBeInTheDocument();
  });

  it('reports a placement that was not saved', async () => {
    mocked.get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.includes('/recommendations') ? RANKED : [REQUEST] } }));
    mocked.post.mockRejectedValue(new Error('offline'));
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    fireEvent.click(await screen.findByRole('button', { name: /accept/i }));
    expect(await screen.findByText(/The bed was not assigned/)).toBeInTheDocument();
  });
});
