// resources/js/Components/cockpit/ActionInboxModal.tsx
//
// P6 WS-5 — the AgentInbox silo page reconciled into the cockpit: an
// alert/action modal over the SAME OperationalActionLifecycleService queue
// (useAgentInbox; decisions go through the shared DecisionQueue). The standalone /ops/agent-inbox page
// remains as a deep-link; this is the in-cockpit path so the loop
// alert → proposal → approval never leaves the surface. Severity encodes
// through the WS-6 riskStatus mapping — identical shape+color everywhere.
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@inertiajs/react';
import { Surface } from '@/Components/ui/Surface';
import { useAgentInbox } from '@/features/ops/hooks';
import { DecisionQueue } from '@/Components/decisions/DecisionQueue';

export function ActionInboxModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const inbox = useAgentInbox();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const approvals = inbox.data?.approvals ?? [];
  // An action still waiting for its decision is listed once, above.
  const awaiting = new Set(approvals.map((approval) => approval.action?.actionId));
  const actions = (inbox.data?.actions ?? []).filter((action) => !awaiting.has(action.actionId));

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-4 pt-[8vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Decision queue"
      data-testid="cockpit-action-inbox"
    >
      <div className="absolute inset-0 bg-black/30" onClick={onClose} aria-hidden="true" />
      <Surface className="relative w-full max-w-2xl p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            Decision queue
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close decision queue"
            className="rounded-md p-1.5 text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <h3 className="mt-3 text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Waiting for a decision
        </h3>
        {inbox.isLoading ? (
          <p className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Loading…</p>
        ) : inbox.isError ? (
          // Unknown is not zero — a failed fetch must never read as an empty queue.
          <p role="alert" className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Approvals unavailable.{' '}
            <button type="button" onClick={() => inbox.refetch()} className="font-medium text-healthcare-primary dark:text-healthcare-primary-dark">
              Retry
            </button>
          </p>
        ) : approvals.length === 0 ? (
          <p className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            No decisions are waiting.
          </p>
        ) : (
          <div className="mt-2">
            <DecisionQueue approvals={approvals} />
          </div>
        )}

        <h3 className="mt-4 text-sm font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Approved and in progress
        </h3>
        {actions.length === 0 ? (
          <p className="mt-2 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Nothing is in progress.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {actions.map((action) => (
              <li
                key={action.actionId}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border px-2.5 py-1.5 dark:border-healthcare-border-dark"
              >
                <span className="truncate text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {action.recommendation?.title ?? action.type}
                </span>
                <span className="shrink-0 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  {action.isOverdue ? 'overdue · ' : ''}{action.status.replaceAll('_', ' ')}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 border-t border-healthcare-border pt-3 dark:border-healthcare-border-dark">
          <Link
            href="/ops/agent-inbox"
            className="text-sm font-medium text-healthcare-primary transition-colors duration-200 hover:text-healthcare-primary-hover dark:text-healthcare-primary-dark"
          >
            Open the decision queue page
          </Link>
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
