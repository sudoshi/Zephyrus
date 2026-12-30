import { useState } from 'react';
import {
  approveEddyDraft,
  dismissEddyAction,
  editEddyDraft,
  proposeEddyAction,
} from '@/features/eddy/api';
import { cockpitStatusStyle } from '@/Components/cockpit/statusStyle';
import { statusForRisk } from '@/Components/cockpit/riskStatus';
import { useEddyStore, type EddyChatMessage } from '@/stores/eddyStore';

interface EddyApprovalCardProps {
  message: EddyChatMessage;
  surface?: string;
}

/**
 * The literal "advice, not autopilot" surface. Eddy proposed a DRAFT action; a
 * human may edit it (bumping its optimistic version), save it to the ops inbox,
 * approve it atomically, or dismiss it. Eddy never executes.
 */
export function EddyApprovalCard({ message, surface }: EddyApprovalCardProps) {
  const action = message.proposedAction;
  const state = message.proposalState ?? 'pending';
  const version = message.proposalVersion ?? 1;
  const approvalUuid = message.proposalApprovalUuid ?? null;

  const setProposalState = useEddyStore((s) => s.setProposalState);
  const updateMessageProposal = useEddyStore((s) => s.updateMessageProposal);
  // P6: when the dock was opened from a cockpit alert, the approved proposal
  // records which alert spawned it (Recommendation evidence.alert_key).
  const alertKey = useEddyStore((s) => s.alertKey);

  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [titleVal, setTitleVal] = useState(action?.title ?? '');
  const [rationaleVal, setRationaleVal] = useState(action?.rationale ?? '');
  const [runnerUpVal, setRunnerUpVal] = useState(action?.runner_up ?? '');
  const [errorText, setErrorText] = useState<string | null>(null);

  if (!action) return null;

  const startEdit = () => {
    setTitleVal(action.title);
    setRationaleVal(action.rationale ?? '');
    setRunnerUpVal(action.runner_up ?? '');
    setErrorText(null);
    setEditing(true);
  };

  const saveEdit = async () => {
    if (busy) return;
    const cleanTitle = titleVal.trim() || action.title;
    const cleanRationale = rationaleVal.trim() || null;
    const cleanRunnerUp = runnerUpVal.trim() || null;

    setBusy(true);
    setErrorText(null);
    try {
      if (approvalUuid) {
        const res = await editEddyDraft(approvalUuid, {
          version,
          title: cleanTitle,
          rationale: cleanRationale,
          runner_up: cleanRunnerUp,
          params: action.params,
        });
        updateMessageProposal(message.id, {
          proposedAction: {
            ...action,
            title: res.title ?? cleanTitle,
            rationale: res.rationale !== undefined ? res.rationale : cleanRationale,
            runner_up: res.runner_up !== undefined ? res.runner_up : cleanRunnerUp,
          },
          proposalVersion: res.version ?? version + 1,
        });
      } else {
        // Persist as a pending server draft (v1) so future edits/approvals are version-locked.
        const res = await proposeEddyAction({
          action_type: action.action_type,
          title: cleanTitle,
          surface,
          params: action.params,
          rationale: cleanRationale,
          runner_up: cleanRunnerUp,
          alert_key: alertKey ?? undefined,
          approve: false,
        });
        updateMessageProposal(message.id, {
          proposedAction: {
            ...action,
            title: cleanTitle,
            rationale: cleanRationale,
            runner_up: cleanRunnerUp,
          },
          proposalApprovalUuid: res.approval_uuid ?? null,
          proposalVersion: res.version ?? 1,
        });
      }
      setEditing(false);
    } catch (err: unknown) {
      const resp = (err as { response?: { status?: number; data?: { error?: string } } })?.response;
      if (resp?.status === 409) {
        setErrorText(resp.data?.error || 'This proposal changed in another session. Refresh before editing.');
      } else {
        setErrorText('Could not save revision right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (busy) return;
    setBusy(true);
    setErrorText(null);
    try {
      if (approvalUuid) {
        await approveEddyDraft(approvalUuid, version);
      } else {
        await proposeEddyAction({
          action_type: action.action_type,
          title: action.title,
          surface,
          params: action.params,
          rationale: action.rationale,
          runner_up: action.runner_up,
          alert_key: alertKey ?? undefined,
          approve: true,
        });
      }
      setProposalState(message.id, 'approved');
    } catch (err: unknown) {
      const resp = (err as { response?: { status?: number; data?: { error?: string } } })?.response;
      if (resp?.status === 409) {
        setErrorText(resp.data?.error || 'Conflict: proposal was already modified or decided.');
      }
      // leave pending so the operator can inspect/retry
    } finally {
      setBusy(false);
    }
  };

  // WS-6: severity encodes through the SAME shape+color vocabulary as the
  // AlertTicker (riskStatus → cockpitStatusStyle) — one mapping, two surfaces.
  const severity = cockpitStatusStyle(statusForRisk(action.risk));

  return (
    <div className="mt-2 rounded-lg border border-healthcare-border bg-healthcare-surface p-3 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1 rounded border border-healthcare-border px-1.5 py-0.5 text-xs dark:border-healthcare-border-dark"
          style={{ color: severity.color }}
        >
          <span role="img" aria-label={severity.label}>{severity.glyph}</span>
          {action.tier} · {action.risk}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-healthcare-text-secondary tabular-nums dark:text-healthcare-text-secondary-dark">
            Proposed action{approvalUuid ? ` · v${version}` : ''}
          </span>
          {state === 'pending' && !editing && (
            <button
              type="button"
              onClick={startEdit}
              disabled={busy}
              className="rounded border border-healthcare-border px-1.5 py-0.5 text-xs text-healthcare-text-secondary hover:bg-healthcare-surface-hover hover:text-healthcare-text-primary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark"
            >
              Edit
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          <input
            type="text"
            value={titleVal}
            onChange={(e) => setTitleVal(e.target.value)}
            aria-label="Proposal title"
            className="w-full rounded-md border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          />
          <textarea
            rows={2}
            value={rationaleVal}
            onChange={(e) => setRationaleVal(e.target.value)}
            aria-label="Proposal rationale"
            placeholder="Rationale"
            className="w-full rounded-md border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          />
          <input
            type="text"
            value={runnerUpVal}
            onChange={(e) => setRunnerUpVal(e.target.value)}
            aria-label="Proposal runner-up"
            placeholder="Runner-up alternative"
            className="w-full rounded-md border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveEdit()}
              disabled={busy}
              className="rounded-md bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark"
            >
              {busy ? 'Saving…' : 'Save revision'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs text-healthcare-text-secondary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{action.title}</p>

          {Object.keys(action.params).length > 0 && (
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
              {Object.entries(action.params).map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-healthcare-text-secondary tabular-nums dark:text-healthcare-text-secondary-dark">{key}</dt>
                  <dd className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{String(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          {action.rationale && (
            <p className="mt-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{action.rationale}</p>
          )}
          {action.runner_up && (
            <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              <span className="font-medium">Runner-up:</span> {action.runner_up}
            </p>
          )}
        </>
      )}

      {errorText && (
        <p className="mt-2 rounded border border-healthcare-warning/40 px-2 py-1 text-xs text-healthcare-warning dark:text-healthcare-warning-dark">
          ▲ {errorText}
        </p>
      )}

      {!editing && (
        <div className="mt-2.5">
          {state === 'pending' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={approve}
                disabled={busy}
                aria-label={`${busy ? 'Approving' : 'Approve'}: ${action.title}`}
                className="rounded-md bg-healthcare-primary px-3 py-1.5 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover disabled:opacity-50 dark:bg-healthcare-primary-dark"
              >
                {busy ? 'Approving…' : 'Approve'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setProposalState(message.id, 'denied');
                  void dismissEddyAction(action.action_type).catch(() => {});
                }}
                disabled={busy}
                aria-label={`Dismiss: ${action.title}`}
                className="rounded-md border border-healthcare-border px-3 py-1.5 text-xs font-medium text-healthcare-text-secondary hover:bg-healthcare-surface-hover disabled:opacity-50 dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-surface-hover-dark"
              >
                Dismiss
              </button>
            </div>
          )}
          {state === 'approved' && (
            <p className="inline-flex items-center gap-1 text-xs text-healthcare-success dark:text-healthcare-success-dark">
              <span aria-hidden="true">✓</span> Approved — sent to the operations inbox.
            </p>
          )}
          {state === 'denied' && (
            <p className="inline-flex items-center gap-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              <span aria-hidden="true">○</span> Dismissed.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
