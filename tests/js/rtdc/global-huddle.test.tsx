import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import GlobalHuddle from '@/Pages/RTDC/GlobalHuddle';

vi.mock('axios');
vi.mock('@/lib/echo', () => ({
  echo: { channel: () => ({ listen: vi.fn() }), leaveChannel: vi.fn(), connector: { pusher: { connection: { bind: vi.fn(), unbind: vi.fn() } } } },
}));
// RTDCPageLayout renders DashboardLayout/TopNavigation, which require a
// DashboardProvider not present in unit tests. Stub it to a passthrough so we
// can assert the page's own content in isolation.
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const mocked = vi.mocked(axios, true);

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('GlobalHuddle (live bed meeting)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the net bed-need and per-unit rollup', async () => {
    mocked.get.mockResolvedValue({
      data: { data: { net_bed_need: 3, total_positive_bed_need: 5, units: [
        { unit_id: 1, unit_name: '5 East', bed_need: 3, capacity_now: 2, demand_expected: 5 },
        { unit_id: 2, unit_name: 'ICU', bed_need: -2, capacity_now: 4, demand_expected: 2 },
      ] } },
    });

    renderWithClient(<GlobalHuddle />);

    await waitFor(() => expect(screen.getByText('5 East')).toBeInTheDocument());
    // The Net Bed Need KpiTile label (exact — the Section summary also contains
    // the phrase "net bed need", so a loose regex would match both).
    expect(screen.getByText('Net Bed Need')).toBeInTheDocument();
    expect(screen.getByText('ICU')).toBeInTheDocument();
  });

  it('lists short units first and shows the discharges that make each row add up', async () => {
    mocked.get.mockResolvedValue({
      data: { data: { net_bed_need: 0, total_positive_bed_need: 1, units: [
        { unit_id: 2, unit_name: 'ICU', bed_need: -2, capacity_now: 4, demand_expected: 2 },
        // 3 open + 3 discharges counted against 7 admissions = short 1
        { unit_id: 1, unit_name: '5 East', bed_need: 1, capacity_now: 3, demand_expected: 7 },
      ] } },
    });

    renderWithClient(<GlobalHuddle />);

    const rows = await screen.findAllByRole('row');
    expect(rows[1]).toHaveTextContent('5 East');
    expect(rows[1]).toHaveTextContent('Short 1');
    expect(within(rows[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['3', '3', '7', 'Short 1']);
    expect(rows[2]).toHaveTextContent('2 spare');
  });

  it('does not call an empty roll-up good capacity', async () => {
    mocked.get.mockResolvedValue({ data: { data: { net_bed_need: 0, total_positive_bed_need: 0, units: [] } } });

    renderWithClient(<GlobalHuddle />);

    expect(await screen.findAllByText('No unit predictions recorded for today')).not.toHaveLength(0);
    expect(screen.queryByText('Open beds and expected discharges cover expected admissions')).not.toBeInTheDocument();
  });

  it('claims neither a value nor good capacity while loading', () => {
    mocked.get.mockReturnValue(new Promise(() => {}));

    renderWithClient(<GlobalHuddle />);

    expect(screen.queryByText('Open beds and expected discharges cover expected admissions')).not.toBeInTheDocument();
    expect(screen.getAllByText('Loading unit predictions')).not.toHaveLength(0);
  });

  it('separates a failed load from an empty roll-up and lets the user retry', async () => {
    mocked.get.mockRejectedValue(new Error('offline'));

    renderWithClient(<GlobalHuddle />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Unit predictions did not load');
    expect(screen.queryByText('Open beds and expected discharges cover expected admissions')).not.toBeInTheDocument();
    expect(screen.queryByText('No unit predictions recorded for today')).not.toBeInTheDocument();

    const calls = mocked.get.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mocked.get.mock.calls.length).toBeGreaterThan(calls));
  });

  it('names units whose bed need has not been computed instead of counting them as balanced', async () => {
    mocked.get.mockResolvedValue({
      data: { data: { net_bed_need: -2, total_positive_bed_need: 0, units: [
        { unit_id: 1, unit_name: '5 East', bed_need: 0, capacity_now: 0, demand_expected: 5 },
        { unit_id: 2, unit_name: 'ICU', bed_need: -2, capacity_now: 4, demand_expected: 2 },
      ] } },
    });

    renderWithClient(<GlobalHuddle />);

    expect(await screen.findByText('Not computed')).toBeInTheDocument();
    expect(screen.getAllByText('1 of 2 units not computed yet')).not.toHaveLength(0);
    expect(screen.queryByText('Open beds and expected discharges cover expected admissions')).not.toBeInTheDocument();
  });
});
