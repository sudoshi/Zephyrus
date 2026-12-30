// "Waiting for your decision": the oldest pending approvals beside the action
// list, with one way into the full queue where each is decided with evidence.
import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { AgentInbox } from '@/features/ops/types';
import { Surface } from '@/Components/ui/Surface';
import { approvalTitle, RiskLabel } from '@/Components/decisions/DecisionQueue';

const TOP = 3;
const TEXT = 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
const MUTED = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

export interface DecisionsPanelProps {
  inbox: AgentInbox | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onOpenQueue: () => void;
}

export function DecisionsPanel({ inbox, loading, failed, onRetry, onOpenQueue }: DecisionsPanelProps) {
  const approvals = inbox?.approvals ?? [];
  const total = inbox?.summary.pendingApprovals ?? approvals.length;

  return (
    <Surface className="flex flex-col p-4" data-testid="cockpit-decisions" aria-labelledby="cockpit-decisions-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cockpit-decisions-title" className={`text-lg font-semibold ${TEXT}`}>Waiting for a decision</h2>
        {!loading && !failed && <span className={`text-sm tabular-nums ${MUTED}`}>{total}</span>}
      </div>

      {loading ? (
        <p className={`mt-3 text-sm ${MUTED}`}>Loading decisions…</p>
      ) : failed ? (
        <p role="alert" className={`mt-3 text-sm ${TEXT}`}>
          The decision queue could not be loaded. This is not the same as none waiting.{' '}
          <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">Retry</button>
        </p>
      ) : approvals.length === 0 ? (
        <p className={`mt-3 text-sm ${MUTED}`}>No decisions are waiting.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
            {approvals.slice(0, TOP).map((approval) => (
              <li key={approval.approvalId} className="py-2">
                <p className={`text-sm font-medium ${TEXT}`}>{approvalTitle(approval)}</p>
                <p className={`mt-0.5 flex flex-wrap items-center gap-x-3 text-xs ${MUTED}`}>
                  <RiskLabel risk={approval.action?.recommendation?.riskLevel} />
                  <span>Owner: {approval.action?.ownerName ?? 'not assigned'}</span>
                </p>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onOpenQueue}
            className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-md bg-healthcare-primary px-4 text-sm font-semibold text-healthcare-on-fill shadow-raised-sm hover:bg-healthcare-primary-hover dark:bg-healthcare-primary-dark dark:text-healthcare-on-fill-dark dark:hover:bg-healthcare-primary-hover-dark"
          >
            {total > TOP ? `Review all ${total} with evidence` : 'Review with evidence'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      )}

      <Link href="/ops/agent-inbox" className="mt-3 text-sm font-medium">
        Open the decision queue page
      </Link>
    </Surface>
  );
}
