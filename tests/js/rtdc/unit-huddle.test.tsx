import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import UnitHuddle from '@/Pages/RTDC/UnitHuddle';

vi.mock('axios');
vi.mock('@/lib/echo', () => ({
  echo: {
    channel: () => ({ listen: vi.fn() }),
    leaveChannel: vi.fn(),
    connector: { pusher: { connection: { bind: vi.fn(), unbind: vi.fn() } } },
  },
}));
// RTDCPageLayout renders DashboardLayout/TopNavigation, which require a
// DashboardProvider not present in unit tests. Stub it to a passthrough that
// still surfaces the live unit name (the page passes it as part of the title)
// as its own queryable node so we can assert on it in isolation.
vi.mock('@/Components/RTDC/RTDCPageLayout', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      {title.split(' — ').map((part: string) => (
        <h1 key={part}>{part}</h1>
      ))}
      {children}
    </div>
  ),
}));
const mocked = vi.mocked(axios, true);

function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('UnitHuddle (live)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders live census from the API and the bed-need readout', async () => {
    mocked.get.mockImplementation((url: string) => {
      if (url === '/api/rtdc/units') {
        return Promise.resolve({ data: { data: [{ unit_id: 1, name: '5 East', type: 'med_surg', staffed_bed_count: 32, census: { occupied: 20, available: 10, blocked: 2, acuity_adjusted_capacity: 8 } }] } });
      }
      if (url.includes('/prediction')) {
        return Promise.resolve({ data: { data: { rtdc_prediction_id: 1, unit_id: 1, service_date: '2026-06-20', horizon: 'by_2pm', discharges_weighted: 2, demand_expected: 5, capacity_now: 2, bed_need: 3, status: 'open' } } });
      }
      if (url.includes('/barriers')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/reliability')) {
        return Promise.resolve({ data: { data: { unit_id: 1, service_date: '2026-06-19', predicted_discharges: 4, actual_discharges: 5, reliability_score: 0.8 } } });
      }
      return Promise.resolve({ data: { data: null } });
    });

    renderWithClient(<UnitHuddle unitId={1} />);

    await waitFor(() => expect(screen.getByText('5 East')).toBeInTheDocument());
    expect(screen.getByText(/short 3 beds/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('80%')).toBeInTheDocument());
  });
});

const UNITS = [
  { unit_id: 7, name: '5 East', type: 'med_surg', staffed_bed_count: 32, census: { occupied: 20, available: 10, blocked: 2, acuity_adjusted_capacity: 8 } },
  { unit_id: 9, name: 'ICU', type: 'icu', staffed_bed_count: 12, census: { occupied: 11, available: 1, blocked: 0, acuity_adjusted_capacity: 1 } },
];

const SAVED = {
  rtdc_prediction_id: 1, unit_id: 7, service_date: '2026-06-20', horizon: 'by_2pm',
  discharges_definite: 3, discharges_probable: 2, discharges_possible: 0, discharges_weighted: 4,
  demand_ed: 4, demand_or: 1, demand_transfer: 0, demand_direct: 0, demand_expected: 5,
  capacity_now: 2, bed_need: -1, status: 'open',
};

/** Each entry is the `data` payload, or an Error to reject with. */
function serve({ units = UNITS, prediction = null, barriers = [] }: { units?: unknown; prediction?: unknown; barriers?: unknown } = {}) {
  const reply = (value: unknown) => (value instanceof Error ? Promise.reject(value) : Promise.resolve({ data: { data: value } }));
  mocked.get.mockImplementation((url: string) => {
    if (url === '/api/rtdc/units') return reply(units);
    if (url.includes('/prediction')) return reply(prediction);
    if (url.includes('/barriers')) return reply(barriers);
    return reply(null);
  });
}

describe('UnitHuddle saved values', () => {
  beforeEach(() => vi.resetAllMocks());

  it('loads the saved predictions into the forms', async () => {
    serve({ prediction: SAVED });
    renderWithClient(<UnitHuddle />);

    await waitFor(() => expect(screen.getByLabelText('definite')).toHaveValue(3));
    expect(screen.getByLabelText('probable')).toHaveValue(2);
    expect(screen.getByLabelText('possible')).toHaveValue(0);
    expect(screen.getByLabelText('ED')).toHaveValue(4);
    expect(screen.getByLabelText('OR')).toHaveValue(1);
  });

  it('keeps the other saved tiers when one is changed and saved', async () => {
    serve({ prediction: SAVED });
    mocked.post.mockResolvedValue({ data: { data: SAVED } });
    mocked.put.mockResolvedValue({ data: { data: SAVED } });
    renderWithClient(<UnitHuddle />);

    await waitFor(() => expect(screen.getByLabelText('definite')).toHaveValue(3));
    fireEvent.change(screen.getByLabelText('definite'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save capacity' }));

    await waitFor(() => expect([...mocked.post.mock.calls, ...mocked.put.mock.calls]).toHaveLength(1));
    const [, body] = [...mocked.post.mock.calls, ...mocked.put.mock.calls][0];
    expect(body).toMatchObject({ definite: 6, probable: 2, possible: 0 });
  });

  it('starts blank and requires every field when nothing is saved', async () => {
    serve({ prediction: null });
    renderWithClient(<UnitHuddle />);

    const definite = await screen.findByLabelText('definite');
    expect(definite).toHaveValue(null);
    const save = screen.getByRole('button', { name: 'Save capacity' });
    await waitFor(() => expect(definite).toBeEnabled());
    expect(save).toBeDisabled();

    fireEvent.change(definite, { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('probable'), { target: { value: '0' } });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('possible'), { target: { value: '0' } });
    expect(save).toBeEnabled();
  });

  it('does not treat unsaved demand as zero demand or show a balanced bed need', async () => {
    serve({ prediction: { ...SAVED, demand_ed: 0, demand_or: 0, demand_expected: 0, capacity_now: 0, bed_need: 0 } });
    renderWithClient(<UnitHuddle />);

    await waitFor(() => expect(screen.getByLabelText('definite')).toHaveValue(3));
    expect(screen.getByLabelText('ED')).toHaveValue(null);
    expect(screen.queryByText('Balanced')).not.toBeInTheDocument();
    expect(screen.getByText('Bed need not computed yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compute bed-need/ })).toBeDisabled();
  });

  it('blocks saving when the saved predictions fail to load', async () => {
    serve({ prediction: new Error('offline') });
    renderWithClient(<UnitHuddle />);

    expect(await screen.findByText('Saved predictions did not load')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save capacity' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save demand' })).not.toBeInTheDocument();
  });

  it('says so when a save fails', async () => {
    serve({ prediction: SAVED });
    mocked.post.mockRejectedValue(new Error('offline'));
    mocked.put.mockRejectedValue(new Error('offline'));
    renderWithClient(<UnitHuddle />);

    await waitFor(() => expect(screen.getByLabelText('definite')).toHaveValue(3));
    fireEvent.click(screen.getByRole('button', { name: 'Save capacity' }));
    expect(await screen.findByText(/Capacity was not saved/)).toBeInTheDocument();
  });
});

describe('UnitHuddle barriers', () => {
  beforeEach(() => vi.resetAllMocks());

  it('reports no open barriers only after an empty response', async () => {
    serve({ prediction: SAVED, barriers: [] });
    renderWithClient(<UnitHuddle />);
    expect(screen.queryByText('No open barriers.')).not.toBeInTheDocument();
    expect(await screen.findByText('No open barriers.')).toBeInTheDocument();
  });

  it('does not report an all-clear when barriers fail to load', async () => {
    serve({ prediction: SAVED, barriers: new Error('offline') });
    renderWithClient(<UnitHuddle />);
    expect(await screen.findByText('Barriers did not load')).toBeInTheDocument();
    expect(screen.queryByText('No open barriers.')).not.toBeInTheDocument();
  });
});

describe('UnitHuddle unit selection', () => {
  beforeEach(() => vi.resetAllMocks());

  it('opens the first listed unit and lets the user switch', async () => {
    serve({ prediction: SAVED });
    renderWithClient(<UnitHuddle />);

    const select = await screen.findByLabelText('Unit');
    expect(select).toHaveValue('7');
    await waitFor(() => expect(mocked.get.mock.calls.some(([url]) => String(url).includes('/units/7/'))).toBe(true));
    expect(within(select).getAllByRole('option')).toHaveLength(2);

    fireEvent.change(select, { target: { value: '9' } });
    await waitFor(() => expect(mocked.get.mock.calls.some(([url]) => String(url).includes('/units/9/'))).toBe(true));
    expect(mocked.get.mock.calls.some(([url]) => String(url).includes('/units/1/'))).toBe(false);
  });

  it('says when the unit list fails to load', async () => {
    serve({ units: new Error('offline') });
    renderWithClient(<UnitHuddle />);
    expect(await screen.findByText('Units did not load')).toBeInTheDocument();
  });
});
