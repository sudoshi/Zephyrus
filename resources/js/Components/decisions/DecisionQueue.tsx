import { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { useDecideApproval } from '@/features/ops/hooks';
import type { AgentInboxApprovalItem } from '@/features/ops/types';
import { cockpitStatusStyle } from '@/Components/cockpit/statusStyle';
import { statusForRisk } from '@/Components/cockpit/riskStatus';
import { formatCoarseDurationSeconds } from '@/lib/duration';

const TEXT = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const SECONDARY_BUTTON =
  'inline-flex h-8 items-center gap-1.5 rounded-md border border-healthcare-border-control bg-healthcare-surface-elevated px-3 text-sm font-semibold text-healthcare-text-primary shadow-raised-sm hover:bg-healthcare-hover disabled:opacity-50 dark:border-healthcare-border-control-dark dark:bg-healthcare-surface-elevated-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark';
const PRIMARY_BUTTON =
  'inline-flex h-8 items-center gap-1.5 rounded-md bg-healthcare-primary px-3 text-sm font-semibold text-healthcare-on-fill shadow-raised-sm hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark dark:text-healthcare-on-fill-dark dark:hover:bg-healthcare-primary-hover-dark';

export function approvalTitle(approval: AgentInboxApprovalItem): string {
  return approval.action?.recommendation?.title ?? approval.action?.type?.replaceAll('_', ' ') ?? 'Action';
}

function words(value: string | null | undefined): string | null {
  return value ? value.replaceAll('_', ' ') : null;
}

function when(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

/** "waiting 2 h" from the request time; null when no time is recorded. */
function waiting(iso: string | null | undefined, nowMs: number): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const seconds = Math.max(0, Math.round((nowMs - ms) / 1000));
  return seconds < 60 ? 'just now' : `waiting ${formatCoarseDurationSeconds(seconds)}`;
}

/** Risk as a glyph plus a word, never colour alone. */
export function RiskLabel({ risk }: { risk: string | null | undefined }) {
  const s = cockpitStatusStyle(statusForRisk(risk));

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${TEXT}`}>
      <span aria-hidden="true" style={{ color: s.color }}>{s.glyph}</span>
      {risk ? `${risk.charAt(0).toUpperCase()}${risk.slice(1)} risk` : 'Risk not recorded'}
    </span>
  );
}

function Evidence({ approval }: { approval: AgentInboxApprovalItem }) {
  const rec = approval.action?.recommendation ?? null;
  const impact = Object.entries(rec?.expectedImpact ?? {});
  const notRecorded = 'Not recorded';

  const rows: Array<[string, string]> = [
    ['Why', rec?.rationale ?? notRecorded],
    ['Applies to', rec?.scopeKey ? `${words(rec.scopeType) ?? 'scope'} ${rec.scopeKey}` : words(rec?.scopeType) ?? notRecorded],
    ['Expected effect', impact.length > 0 ? impact.map(([key, value]) => `${key.replaceAll('_', ' ')}: ${String(value)}`).join(' · ') : notRecorded],
    ['Confidence', rec?.confidence !== null && rec?.confidence !== undefined ? `${Math.round(rec.confidence * 100)}%` : notRecorded],
    ['Drafted by', words(rec?.source) ?? notRecorded],
    ['Action type', words(approval.action?.type) ?? notRecorded],
    ['Requested', when(approval.requestedAtIso) ?? notRecorded],
    ['Due', when(approval.action?.dueAtIso) ?? notRecorded],
    ['Expires', when(approval.action?.expiresAtIso) ?? notRecorded],
  ];

  return (
    <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 rounded-md border border-healthcare-border bg-healthcare-well p-3 text-sm shadow-inset dark:border-healthcare-border-dark dark:bg-healthcare-well-dark">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className={`font-medium ${MUTED}`}>{label}</dt>
          <dd className={value === notRecorded ? MUTED : TEXT}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DecisionRow({ approval, nowMs }: { approval: AgentInboxApprovalItem; nowMs: number }) {
  const decide = useDecideApproval();
  const [reviewing, setReviewing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const title = approvalTitle(approval);
  const waited = waiting(approval.requestedAtIso, nowMs);
  const owner = approval.action?.ownerName ?? null;

  const submit = (decision: 'approved' | 'rejected') => {
    decide.mutate({ approvalId: approval.approvalId, decision, reason: decision === 'rejected' ? reason.trim() || undefined : undefined });
  };

  const denied = decide.isError
    && (decide.error as { response?: { status?: number } } | null)?.response?.status === 403;

  return (
    <li className="rounded-md border border-healthcare-border bg-healthcare-surface p-3 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${TEXT}`}>{title}</p>
          <p className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${MUTED}`}>
            <RiskLabel risk={approval.action?.recommendation?.riskLevel} />
            <span>Owner: {owner ?? 'not assigned'}</span>
            {waited !== null && <span className="tabular-nums">{waited}</span>}
          </p>
        </div>
        <button
          type="button"
          className={SECONDARY_BUTTON}
          aria-expanded={reviewing}
          aria-label={`${reviewing ? 'Close review of' : 'Review'}: ${title}`}
          onClick={() => { setReviewing(!reviewing); setRejecting(false); }}
        >
          {reviewing ? 'Close' : 'Review and decide'}
        </button>
      </div>

      {reviewing && (
        <>
          <Evidence approval={approval} />
          {rejecting ? (
            <div className="mt-3">
              <label htmlFor={`reject-reason-${approval.approvalId}`} className={`block text-sm font-medium ${TEXT}`}>
                Reason for rejecting (optional)
              </label>
              <input
                id={`reject-reason-${approval.approvalId}`}
                type="text"
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-1 w-full"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={SECONDARY_BUTTON} disabled={decide.isPending} onClick={() => submit('rejected')} aria-label={`Confirm reject: ${title}`}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  {decide.isPending ? 'Rejecting' : 'Confirm reject'}
                </button>
                <button type="button" className={SECONDARY_BUTTON} disabled={decide.isPending} onClick={() => setRejecting(false)}>
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={PRIMARY_BUTTON} disabled={decide.isPending} onClick={() => submit('approved')} aria-label={`Approve: ${title}`}>
                <Check className="h-4 w-4" aria-hidden="true" />
                {decide.isPending ? 'Approving' : 'Approve'}
              </button>
              <button type="button" className={SECONDARY_BUTTON} disabled={decide.isPending} onClick={() => setRejecting(true)} aria-label={`Reject: ${title}`}>
                <X className="h-4 w-4" aria-hidden="true" />
                Reject
              </button>
            </div>
          )}
          {decide.isError && (
            <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-healthcare-critical dark:text-healthcare-critical-dark">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
              {denied
                ? 'Your role cannot decide this item. Ask its owner or a supervisor.'
                : 'The decision was not saved. It may already have been decided; reload and try again.'}
            </p>
          )}
        </>
      )}
    </li>
  );
}

/**
 * The one place a pending approval is decided: evidence first, then Approve
 * or Reject on the same item. Used by the decisions page and the cockpit.
 */
export function DecisionQueue({ approvals, nowMs = Date.now() }: { approvals: AgentInboxApprovalItem[]; nowMs?: number }) {
  return (
    <ul className="space-y-2" aria-label="Decisions waiting">
      {approvals.map((approval) => (
        <DecisionRow key={approval.approvalId} approval={approval} nowMs={nowMs} />
      ))}
    </ul>
  );
}
