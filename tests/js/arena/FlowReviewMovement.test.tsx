// tests/js/arena/FlowReviewMovement.test.tsx
//
// Smoke test for the 48-Hour Flow Review movement: it parses the artifact, ranks barriers worst-first, drives one selection atom across the rail and the
// corrective-action panel, and renders the deviant cases the Study drops.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FlowReviewMovement } from '@/Components/arena/review/FlowReviewMovement';
import { fetchArenaReview, runArenaReview } from '@/features/arena/api';
import { REVIEW_FIXTURE } from '@/features/arena/reviewFixture';

// Each barrier legitimately has two affordances — a chronobar marker and a rail
// row — so scope row queries to the rail (its heading's container) to target one.
function rail() {
  return within(screen.getByRole('heading', { name: /Barriers this window/ }).parentElement as HTMLElement);
}

vi.mock('@/features/arena/api', () => ({
  fetchArenaReview: vi.fn(),
  runArenaReview: vi.fn(),
  fetchArenaMap: vi.fn(),
  fetchArenaSummary: vi.fn(),
  fetchArenaConformance: vi.fn(),
  fetchArenaPerformance: vi.fn(),
  fetchArenaNarrative: vi.fn(),
}));

// reactflow needs real layout; stub the map so the test targets the movement's
// composition/selection logic, not the (already-shipped) OcdfgMap.
vi.mock('@/Components/arena/review/ReviewFlowMap', () => ({
  ReviewFlowMap: () => null,
}));

function renderMovement() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FlowReviewMovement aiEnabled canApprove />
    </QueryClientProvider>,
  );
}

const fetchReview = vi.mocked(fetchArenaReview);
const runReview = vi.mocked(runArenaReview);
/** Axios rejects a 503, so the reason arrives on the error rather than as data. */
const unavailable = (reason: string) => Object.assign(new Error('503'), { response: { status: 503, data: { available: false, reason } } });

beforeEach(() => {
  fetchReview.mockReset().mockResolvedValue(REVIEW_FIXTURE);
  runReview.mockReset();
});

describe('FlowReviewMovement', () => {
  it('renders a review: summary, ranked barriers, and the worst barrier as default action', async () => {
    renderMovement();

    // Summary strip
    expect(await screen.findByText('Open barriers')).toBeInTheDocument();

    // All three unified-taxonomy barriers render in the rail.
    expect(rail().getByRole('button', { name: /Bed-assign → transport hand-off breaching/ })).toBeInTheDocument();
    expect(rail().getByRole('button', { name: /Sepsis antibiotic late vs SEP-3/ })).toBeInTheDocument();
    expect(rail().getByRole('button', { name: /Isolation bed shortage/ })).toBeInTheDocument();

    // Worst-first: the critical flow barrier is the default selection, so its
    // pending draft shows in the corrective-action panel.
    expect(screen.getByText(/Pre-page transport on bed_assigned/)).toBeInTheDocument();
    expect(screen.getByText('PENDING APPROVAL')).toBeInTheDocument();
  });

  it('selection atom: clicking the care barrier swaps the action panel and reveals its deviant cases', async () => {
    renderMovement();
    await screen.findByText('Open barriers');

    fireEvent.click(rail().getByRole('button', { name: /Sepsis antibiotic late vs SEP-3/ }));

    // Panel now shows the sepsis draft.
    expect(screen.getByText(/Sepsis order-set: abx pre-selected at triage/)).toBeInTheDocument();

    // The deviant cases the Study fetches-then-drops are now reachable.
    const casesButton = screen.getByRole('button', { name: /View 3 deviant cases/ });
    fireEvent.click(casesButton);
    expect(screen.getByText('enc-3d9f21')).toBeInTheDocument();
  });

  it('shows loading, and no sample, while the review is on its way', () => {
    fetchReview.mockReturnValue(new Promise(() => {}));
    renderMovement();
    expect(screen.getByText('Loading the review…')).toBeVisible();
    expect(screen.queryByText('Open barriers')).toBeNull();
  });

  it('offers a first run when no review exists, and shows the result', async () => {
    fetchReview.mockRejectedValueOnce(unavailable('no_review')).mockResolvedValue(REVIEW_FIXTURE);
    runReview.mockResolvedValue(REVIEW_FIXTURE);
    renderMovement();
    expect(await screen.findByText('No 48-hour review yet')).toBeVisible();
    expect(screen.queryByText('Open barriers')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Run review' }));
    expect(await screen.findByText('Open barriers')).toBeVisible();
  });

  it('says why a review is unavailable, and reports a run that fails', async () => {
    fetchReview.mockRejectedValue(unavailable('sidecar_unreachable'));
    runReview.mockRejectedValue(unavailable('sidecar_unreachable'));
    renderMovement();
    expect(await screen.findByText('Review unavailable')).toBeVisible();
    expect(screen.getByText(/sidecar unreachable/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Run review' }));
    expect(await screen.findByText(/The review could not be run/)).toBeVisible();
  });

  it.each([
    ['a failed request', () => fetchReview.mockRejectedValue(new Error('Network Error'))],
    ['a response it cannot read', () => fetchReview.mockResolvedValue({ available: true })],
  ])('shows %s as a failure that can be retried', async (_name, arrange) => {
    arrange();
    renderMovement();
    const alert = await screen.findByRole('alert');
    expect(screen.queryByText('Open barriers')).toBeNull();

    fetchReview.mockResolvedValue(REVIEW_FIXTURE);
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Open barriers')).toBeVisible());
  });
});
