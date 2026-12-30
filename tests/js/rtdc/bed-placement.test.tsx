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
    fireEvent.click(await screen.findByRole('button', { name: 'Assign bed 5E-01' }));
    expect(await screen.findByText(/The bed was not assigned/)).toBeInTheDocument();
  });

  const SECOND = { ...RANKED.recommendations[0], bed_id: 12, bed_label: '5E-02' };
  const serve = (ranked: unknown, requests: unknown[] = [REQUEST]) =>
    mocked.get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.includes('/recommendations') ? ranked : requests } }));

  it('shows how long each patient has waited and what they need', async () => {
    serve(RANKED, [{ ...REQUEST, created_at: new Date(Date.now() - 3 * 3600_000).toISOString(), isolation_required: 'contact' }]);
    renderPage();
    expect(await screen.findByText('Emergency department')).toBeInTheDocument();
    expect(screen.getByText(/Waiting 3 hr/)).toBeInTheDocument();
    expect(screen.getByText(/contact isolation/)).toBeInTheDocument();
  });

  it('says the request time is not recorded instead of inventing a wait', async () => {
    serve(RANKED);
    renderPage();
    expect(await screen.findByText('Request time not recorded')).toBeInTheDocument();
  });

  it('records the best fit as accepted and another bed as an override', async () => {
    serve({ ...RANKED, recommendations: [RANKED.recommendations[0], SECOND] });
    mocked.post.mockResolvedValue({ data: { data: {} } });
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    fireEvent.click(await screen.findByRole('button', { name: 'Assign bed 5E-02' }));
    await screen.findByText('Bed assigned.');
    expect(mocked.post).toHaveBeenCalledWith('/api/rtdc/bed-requests/4/decision', { action: 'edited', chosen_bed_id: 12 });
  });

  it('shows only the first few of many safe beds', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...SECOND, bed_id: 100 + i, bed_label: `B-${i}` }));
    serve({ ...RANKED, recommendations: many });
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    await screen.findByText('B-0');
    expect(screen.getAllByRole('button', { name: /^Assign bed/ })).toHaveLength(4);
    expect(screen.getByRole('button', { name: /Show more of the 26 other safe beds/ })).toBeInTheDocument();
  });

  it('records that none of the beds fit, with the reason', async () => {
    serve(RANKED);
    mocked.post.mockResolvedValue({ data: { data: {} } });
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    fireEvent.click(await screen.findByRole('button', { name: 'None of these fit' }));
    fireEvent.change(screen.getByLabelText(/Why do none of these fit/), { target: { value: 'Family asked for 6 West' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    expect(await screen.findByText(/still waiting/)).toBeInTheDocument();
    expect(mocked.post).toHaveBeenCalledWith('/api/rtdc/bed-requests/4/decision', { action: 'rejected', reason: 'Family asked for 6 West' });
  });

  it('groups the beds ruled out for safety by reason', async () => {
    serve({ ...RANKED, excluded: [{ bed_id: 1, reason: 'safety: isolation mismatch' }, { bed_id: 2, reason: 'safety: isolation mismatch' }] });
    renderPage();
    fireEvent.click(await screen.findByText('PT-4'));
    expect(await screen.findByText('2 open beds ruled out for safety')).toBeInTheDocument();
    expect(screen.getByText(/isolation mismatch/)).toBeInTheDocument();
  });
});
