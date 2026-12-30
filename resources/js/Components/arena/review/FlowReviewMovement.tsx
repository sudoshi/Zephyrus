// resources/js/Components/arena/review/FlowReviewMovement.tsx
//
// Orchestrator for the 48-Hour Flow Review. Owns the ONE selection atom the
// whole movement shares, the Run-review mutation, and the boundary parse. Reads
// one persisted artifact (arenaReviewResponseSchema) — degrading to an in-place
// card, never a white screen or a sample — exactly like the Study.
import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { runArenaReview } from '@/features/arena/api';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { useArenaReview } from '@/features/arena/hooks';
import { arenaReviewResponseSchema, type ArenaReviewResponse, type RankedBarrier } from '@/features/arena/reviewSchema';
import { SEVERITY_RANK } from './format';
import { BarrierRail } from './BarrierRail';
import { CorrectiveActionPanel } from './CorrectiveActionPanel';
import { ReviewChronobar } from './ReviewChronobar';
import { ReviewFlowMap } from './ReviewFlowMap';
import { ReviewHeader, type Freshness } from './ReviewHeader';
import { ReviewSummaryStrip } from './ReviewSummaryStrip';

// GET and run answer 503 with {available:false, reason}, which axios raises as an error.
function parseReview(payload: unknown): ArenaReviewResponse | null {
  const parsed = arenaReviewResponseSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}

function refusalReason(error: unknown): string | null {
  const refusal = parseReview((error as { response?: { data?: unknown } } | null)?.response?.data);
  return refusal && !refusal.available ? refusal.reason : null;
}

function InfoCard({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-healthcare-border bg-healthcare-surface p-6 shadow-sm dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <h2 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{title}</h2>
      <p className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{body}</p>
      {children}
    </div>
  );
}

interface Props {
  aiEnabled: boolean;
  canApprove: boolean;
  lensLabel?: string;
}

export function FlowReviewMovement({ aiEnabled, canApprove, lensLabel }: Props) {
  const [selectedBarrierId, setSelectedBarrierId] = useState<string | null>(null);
  const reviewQuery = useArenaReview();
  const queryClient = useQueryClient();

  const runMutation = useMutation({
    mutationFn: runArenaReview,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['arena', 'review'] }),
  });

  const review = useMemo(() => parseReview(reviewQuery.data), [reviewQuery.data]);

  // Worst-first ranking, shared by the rail and the default selection.
  const barriers = useMemo<RankedBarrier[]>(() => {
    if (!review || !review.available) return [];
    return [...review.barriers].sort((a, b) => {
      const bySeverity = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
      if (bySeverity !== 0) return bySeverity;
      return Math.abs(b.metric.delta_pct ?? 0) - Math.abs(a.metric.delta_pct ?? 0);
    });
  }, [review]);

  const runFailure = runMutation.isError && (
    <p role="alert" className="mt-3 text-sm text-healthcare-critical dark:text-healthcare-critical-dark">
      The review could not be run{refusalReason(runMutation.error) ? `: ${refusalReason(runMutation.error)?.replaceAll('_', ' ')}` : ''}. Try again.
    </p>
  );

  if (!review?.available) {
    if (reviewQuery.isLoading) {
      return <InfoCard title="Loading the review…" body="Fetching the latest 48-hour Flow Review artifact." />;
    }

    const reason = review ? review.reason : refusalReason(reviewQuery.error);
    if (reason === null) {
      return (
        <OperationalDataError
          title="The 48-hour review could not be loaded"
          error={reviewQuery.error}
          onRetry={() => void reviewQuery.refetch()}
        />
      );
    }

    // The header's Run button needs a review, so a first run has to start here.
    const none = reason === 'no_review';
    return (
      <InfoCard
        title={none ? 'No 48-hour review yet' : 'Review unavailable'}
        body={none
          ? 'No review has been generated for this window. Run one to discover the flow, rank barriers, and draft corrective actions.'
          : `The Flow Review could not load: ${reason.replaceAll('_', ' ')}. Check that the process mining service is running, then run the review.`}
      >
        <button
          type="button"
          onClick={() => runMutation.mutate()}
          disabled={runMutation.isPending}
          className="mt-4 rounded-md bg-healthcare-primary px-3 py-1.5 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark transition-colors hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-healthcare-gold disabled:opacity-60 dark:bg-healthcare-primary-dark"
        >
          {runMutation.isPending ? 'Running review…' : 'Run review'}
        </button>
        {runFailure}
      </InfoCard>
    );
  }

  // Default selection is the worst barrier; the atom is the only cross-component state.
  const effectiveSelectedId = selectedBarrierId ?? barriers[0]?.id ?? null;
  const selectedBarrier: RankedBarrier | null = barriers.find((barrier) => barrier.id === effectiveSelectedId) ?? null;
  const freshness: Freshness = review.stale ? 'stale' : review.cached ? 'cached' : 'fresh';

  return (
    <div className="space-y-4">
      <ReviewHeader
        windowLabel={review.window.label}
        priorLabel={review.prior_window_label}
        freshness={freshness}
        generatedAt={review.generated_at}
        lensLabel={lensLabel}
        onRun={() => runMutation.mutate()}
        running={runMutation.isPending}
      />
      {runFailure}
      <ReviewChronobar window={review.window} barriers={barriers} selectedId={effectiveSelectedId} onSelect={setSelectedBarrierId} />
      <ReviewSummaryStrip stats={review.stats} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr,24rem]">
        <ReviewFlowMap
          map={review.map}
          performanceIndex={review.performance_index}
          barriers={barriers}
          selectedBarrier={selectedBarrier}
          onSelect={setSelectedBarrierId}
        />
        <BarrierRail barriers={barriers} selectedId={effectiveSelectedId} onSelect={setSelectedBarrierId} />
      </div>
      {/* key remounts the panel per barrier so its approve/draft mutation state
          (and the deviant-cases toggle) never leaks onto the next selection. */}
      <CorrectiveActionPanel key={effectiveSelectedId ?? 'none'} barrier={selectedBarrier} aiEnabled={aiEnabled} canApprove={canApprove} />
    </div>
  );
}
