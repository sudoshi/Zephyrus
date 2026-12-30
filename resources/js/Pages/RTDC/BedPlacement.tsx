import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import { RecommendationCard } from '@/Components/RTDC/RecommendationCard';
import { Surface } from '@/Components/ui/Surface';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { fetchPendingRequests, fetchRecommendations, postDecision, type DecisionInput } from '@/features/rtdc/bedPlacement';
import { formatCoarseDurationSeconds } from '@/lib/duration';
import type { BedRequest } from '@/schemas/rtdc';

const SOURCE_LABEL: Record<BedRequest['source'], string> = {
  ed: 'Emergency department',
  transfer: 'Transfer in',
  direct: 'Direct admission',
  or: 'After surgery',
};
const UNIT_LABEL: Record<BedRequest['required_unit_type'], string> = {
  any: 'Any unit',
  med_surg: 'Med/surg',
  icu: 'ICU',
  step_down: 'Step-down',
};
const SHOWN_AT_FIRST = 4;

function waitingText(createdAt: string | null | undefined, now: number): string {
  if (!createdAt) return 'Request time not recorded';
  const started = Date.parse(createdAt);
  if (Number.isNaN(started)) return 'Request time not recorded';
  return `Waiting ${formatCoarseDurationSeconds(Math.max(0, (now - started) / 1000))}`;
}

function needs(request: BedRequest): string {
  const parts = [UNIT_LABEL[request.required_unit_type], `acuity tier ${request.acuity_tier}`];
  if (request.isolation_required !== 'none') parts.push(`${request.isolation_required} isolation`);
  if (request.service) parts.push(request.service);
  return parts.join(' · ');
}

function failureText(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 409) return 'That bed was taken a moment ago. The list has been refreshed; choose another bed.';
    if (status === 422) return 'That bed no longer meets the safety rules for this patient. Choose another bed.';
    if (status === 403) return 'Your account is not allowed to assign beds.';
  }
  return 'The decision was not saved. Check your connection and try again.';
}

export default function BedPlacement() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const [shown, setShown] = useState(SHOWN_AT_FIRST);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const requestsQuery = useQuery({ queryKey: ['rtdc', 'bed-requests'], queryFn: fetchPendingRequests });
  const recsQuery = useQuery({
    queryKey: ['rtdc', 'recommendations', selected],
    queryFn: () => fetchRecommendations(selected as number),
    enabled: selected !== null,
  });
  const requests = requestsQuery.data;
  const recs = recsQuery.data;
  const now = requestsQuery.dataUpdatedAt || Date.now();
  const current = requests?.find((r) => r.bed_request_id === selected) ?? null;

  const decide = useMutation({
    mutationFn: ({ id, input }: { id: number; input: DecisionInput }) => postDecision(id, input),
    onSuccess: (_data, { input }) => {
      void qc.invalidateQueries({ queryKey: ['rtdc', 'bed-requests'] });
      void qc.invalidateQueries({ queryKey: ['rtdc', 'units'] });
      if (input.action === 'rejected') {
        setNotice('Recorded that none of the suggested beds fit. The request is still waiting.');
        setDeclining(false);
        setReason('');
      } else {
        setNotice('Bed assigned.');
        setSelected(null);
      }
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: ['rtdc', 'recommendations', selected] });
    },
  });

  const excludedSummary = useMemo(() => {
    if (!recs || recs.excluded.length === 0) return [];
    const counts = new Map<string, number>();
    for (const item of recs.excluded) {
      const text = item.reason.replace(/^safety:\s*/, '');
      counts.set(text, (counts.get(text) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [recs]);

  const choose = (id: number) => {
    setSelected(id);
    setShown(SHOWN_AT_FIRST);
    setDeclining(false);
    setReason('');
    setNotice(null);
    decide.reset();
  };

  const topBedId = recs?.recommendations[0]?.bed_id ?? null;
  const assign = (bedId: number) => {
    if (selected === null) return;
    setNotice(null);
    // Taking a bed other than the best fit is recorded as an override.
    decide.mutate({ id: selected, input: { action: bedId === topBedId ? 'accepted' : 'edited', chosen_bed_id: bedId } });
  };

  const heading = 'text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
  const muted = 'text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
  const quietButton =
    'inline-flex h-9 items-center rounded-md border border-healthcare-border-control bg-healthcare-surface px-4 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-60 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';

  return (
    <RTDCPageLayout title="Bed Placement" subtitle="Patients waiting for a bed, longest wait first, with the safe beds for each">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(18rem,1fr)_minmax(0,2fr)]">
        <Surface className="p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className={heading}>Waiting for a bed</h2>
            {requests && <span className="text-sm tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{requests.length}</span>}
          </div>
          {requestsQuery.isPending && <p className={`mt-2 ${muted}`}>Loading pending requests…</p>}
          {requestsQuery.isError && (
            <OperationalDataError title="Pending requests did not load" error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
          )}
          {requests?.length === 0 && <p className={`mt-2 ${muted}`}>No pending requests.</p>}
          <ul className="mt-3 flex flex-col gap-2">
            {(requests ?? []).map((r) => {
              const active = selected === r.bed_request_id;
              return (
                <li key={r.bed_request_id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => choose(r.bed_request_id)}
                    className={`w-full rounded-md border p-3 text-left ${
                      active
                        ? 'border-healthcare-primary bg-healthcare-hover shadow-inset dark:border-healthcare-primary-dark dark:bg-healthcare-hover-dark'
                        : 'border-healthcare-border-control bg-healthcare-surface shadow-raised-sm hover:bg-healthcare-hover dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-dark dark:hover:bg-healthcare-hover-dark'
                    }`}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{SOURCE_LABEL[r.source]}</span>
                      <span className="text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{waitingText(r.created_at, now)}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{needs(r)}</span>
                    <span className="mt-0.5 block truncate font-mono text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{r.patient_ref}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Surface>

        <section aria-label="Safe beds" className="flex min-w-0 flex-col gap-3">
          <h2 className={heading}>{current ? `Safe beds for ${SOURCE_LABEL[current.source].toLowerCase()} patient` : 'Safe beds'}</h2>
          {current && <p className={muted}>Needs: {needs(current)}. Assigning is your decision; nothing is assigned automatically.</p>}
          {notice !== null && <p role="status" className="text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{notice}</p>}
          {selected === null && <p className={muted}>Select a pending request to see the beds that are safe for that patient.</p>}
          {selected !== null && recsQuery.isPending && <p className={muted}>Loading recommendations…</p>}
          {recsQuery.isError && (
            <OperationalDataError title="Recommendations did not load" error={recsQuery.error} onRetry={() => void recsQuery.refetch()} />
          )}
          {decide.isError && (
            <p role="alert" className="text-sm font-medium text-healthcare-critical dark:text-healthcare-critical-dark">
              The bed was not assigned. {failureText(decide.error)}
            </p>
          )}
          {recs && recs.recommendations.length === 0 && (
            <p role="alert" className="rounded-md border border-healthcare-critical p-4 text-sm font-medium text-healthcare-critical dark:border-healthcare-critical-dark dark:text-healthcare-critical-dark">
              No safe bed is available. Every open bed failed a safety rule for this patient ({recs.excluded.length} ruled out).
            </p>
          )}
          {recs?.recommendations.slice(0, shown).map((rec, i) => (
            <RecommendationCard
              key={rec.bed_id}
              rec={rec}
              isTop={i === 0}
              runnerUpDelta={recs.runner_up_delta}
              busy={decide.isPending}
              onAccept={assign}
            />
          ))}
          {recs && recs.recommendations.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {recs.recommendations.length > shown && (
                <button type="button" className={quietButton} onClick={() => setShown((n) => n + 10)}>
                  Show more of the {recs.recommendations.length - shown} other safe beds
                </button>
              )}
              {!declining && (
                <button type="button" className={quietButton} onClick={() => setDeclining(true)}>
                  None of these fit
                </button>
              )}
            </div>
          )}
          {declining && selected !== null && (
            <Surface elevation="flat" className="p-4">
              <label htmlFor="placement-decline-reason" className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Why do none of these fit? (optional)
              </label>
              <input
                id="placement-decline-reason"
                value={reason}
                maxLength={500}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-healthcare-border-control bg-healthcare-well px-3 text-sm text-healthcare-text-primary shadow-inset dark:border-healthcare-border-control-dark dark:bg-healthcare-well-dark dark:text-healthcare-text-primary-dark"
              />
              <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                This is recorded for review. The request stays in the waiting list.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className={quietButton}
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: selected, input: { action: 'rejected', reason: reason.trim() || undefined } })}
                >
                  Record
                </button>
                <button type="button" className={quietButton} onClick={() => setDeclining(false)}>Cancel</button>
              </div>
            </Surface>
          )}
          {excludedSummary.length > 0 && (
            <details className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              <summary className="cursor-pointer">{recs?.excluded.length} open beds ruled out for safety</summary>
              <ul className="mt-1 list-disc pl-5">
                {excludedSummary.map(([text, count]) => (
                  <li key={text}><span className="tabular-nums">{count}</span>: {text}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </RTDCPageLayout>
  );
}
