import { executeCredentialRotation, type CredentialRotationInput, type IntegrationControlPlane } from '@/features/integrations/api';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { useState } from 'react';
import { EmptyRows, Metric, Panel, StatusBadge, Table, cellClass, formatTime, humanize, primaryCellClass } from './primitives';

export function GovernedDecisionControls({
  change,
  currentUserId,
  scopeMatches,
  onRefresh,
}: {
  change: IntegrationControlPlane['governedChanges'][number];
  currentUserId: number | null;
  scopeMatches: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!scopeMatches) {
    return <p className="text-xs/[16px] text-healthcare-warning dark:text-healthcare-warning-dark">Select the governed request&apos;s exact organization, facility, and source boundary before deciding it.</p>;
  }

  if (currentUserId === change.authorUserId) {
    return <p className="text-xs/[16px] text-healthcare-warning dark:text-healthcare-warning-dark">Independent approver required; the author cannot decide this request.</p>;
  }

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await axios.post(`/api/admin/integrations/governed-changes/${change.changeRequestUuid}/decision`, {
        decision,
        reason: reason.trim(),
      });
      setReason('');
      await onRefresh();
    } catch (caught) {
      if (axios.isAxiosError(caught) && caught.response?.status === 428) {
        const reauthenticationUrl = caught.response.data?.error?.reauthentication_url;
        if (typeof reauthenticationUrl === 'string') {
          router.visit(reauthenticationUrl);
          return;
        }
      }
      setError(
        axios.isAxiosError(caught) && typeof caught.response?.data?.error?.message === 'string'
          ? caught.response.data.error.message
          : 'The governed decision was not recorded. Verify step-up, scope, and segregation of duties.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 grid gap-2 md:grid-cols-[10rem_1fr_auto] md:items-end">
      <label className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        Decision
        <select value={decision} onChange={(event) => setDecision(event.target.value as 'approved' | 'rejected')} className="mt-1 block w-full rounded-md border-healthcare-border bg-healthcare-surface text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark">
          <option value="approved">Approve</option>
          <option value="rejected">Reject</option>
        </select>
      </label>
      <label className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        Independent rationale
        <input value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={500} placeholder="10–500 characters; no PHI or credentials" className="mt-1 block w-full rounded-md border-healthcare-border bg-healthcare-surface text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark" />
      </label>
      <button type="button" onClick={submit} disabled={busy || reason.trim().length < 10} className="rounded-md bg-healthcare-primary px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? 'Recording…' : 'Record decision'}
      </button>
      {error ? <p role="alert" className="text-xs text-healthcare-critical md:col-span-3 dark:text-healthcare-critical-dark">{error}</p> : null}
    </div>
  );
}

export function GovernedExecutionControl({
  change,
  scopeMatches,
  onRefresh,
}: {
  change: IntegrationControlPlane['governedChanges'][number];
  scopeMatches: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotation, setRotation] = useState({
    secretRef: '', certificateRef: '', jwksUri: '', validFrom: '', expiresAt: '', rotatesAt: '', overlapEndsAt: '',
  });
  const isRotation = change.actionType === 'rotate_integration_credential';
  const [rotationSourceId, rotationCredentialId] = isRotation
    ? change.subjectId.split(':').map((value) => Number(value))
    : [0, 0];
  const endpoint = change.actionType === 'activate_production_source'
    ? 'execute-source-activation'
    : change.actionType === 'schedule_production_source_activation'
      ? 'execute-source-activation-schedule'
    : change.actionType === 'apply_source_configuration'
      ? 'execute-source-configuration'
      : isRotation
        ? 'execute-credential-rotation'
        : null;
  if (change.status !== 'approved' || endpoint === null) return <span className="text-xs text-healthcare-text-secondary">Not applicable</span>;
  if (!scopeMatches) return <span className="text-xs text-healthcare-warning">Select exact scope</span>;

  const execute = async () => {
    setBusy(true);
    setError(null);
    try {
      if (isRotation) {
        const input: CredentialRotationInput = {
          ...(rotation.secretRef ? { secret_ref: rotation.secretRef } : {}),
          ...(rotation.certificateRef ? { certificate_ref: rotation.certificateRef } : {}),
          ...(rotation.jwksUri ? { jwks_uri: rotation.jwksUri } : {}),
          ...(rotation.validFrom ? { valid_from: rotation.validFrom } : {}),
          ...(rotation.expiresAt ? { expires_at: rotation.expiresAt } : {}),
          ...(rotation.rotatesAt ? { rotates_at: rotation.rotatesAt } : {}),
          ...(rotation.overlapEndsAt ? { rotation_overlap_ends_at: rotation.overlapEndsAt } : {}),
        };
        await executeCredentialRotation(change.changeRequestUuid, rotationSourceId, rotationCredentialId, input);
      } else {
        await axios.post(`/api/admin/integrations/governed-changes/${change.changeRequestUuid}/${endpoint}`);
      }
      await onRefresh();
    } catch (caught) {
      if (axios.isAxiosError(caught) && caught.response?.status === 428) {
        const url = caught.response.data?.error?.reauthentication_url;
        if (typeof url === 'string') {
          router.visit(url);
          return;
        }
      }
      setError(axios.isAxiosError(caught) && typeof caught.response?.data?.error?.message === 'string'
        ? caught.response.data.error.message
        : 'The exact approved version could not be executed.');
    } finally {
      setBusy(false);
    }
  };

  if (isRotation) {
    const hasTarget = [rotation.secretRef, rotation.certificateRef, rotation.jwksUri, rotation.validFrom, rotation.expiresAt, rotation.rotatesAt, rotation.overlapEndsAt].some(Boolean);
    return <div className="grid min-w-72 gap-1">
      <input aria-label="Approved secret reference" value={rotation.secretRef} onChange={(event) => setRotation({ ...rotation, secretRef: event.target.value })} placeholder="Exact approved secret reference" className="rounded border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" />
      <input aria-label="Approved certificate reference" value={rotation.certificateRef} onChange={(event) => setRotation({ ...rotation, certificateRef: event.target.value })} placeholder="Exact approved certificate reference" className="rounded border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" />
      <input aria-label="Approved JWKS URI" value={rotation.jwksUri} onChange={(event) => setRotation({ ...rotation, jwksUri: event.target.value })} placeholder="Exact approved JWKS URI" className="rounded border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" />
      <div className="grid grid-cols-2 gap-1">
        <label className="text-xs text-healthcare-text-secondary">Valid from<input type="datetime-local" value={rotation.validFrom} onChange={(event) => setRotation({ ...rotation, validFrom: event.target.value })} className="block w-full rounded border border-healthcare-border bg-healthcare-surface px-1 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" /></label>
        <label className="text-xs text-healthcare-text-secondary">Expires at<input type="datetime-local" value={rotation.expiresAt} onChange={(event) => setRotation({ ...rotation, expiresAt: event.target.value })} className="block w-full rounded border border-healthcare-border bg-healthcare-surface px-1 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" /></label>
        <label className="text-xs text-healthcare-text-secondary">Rotates at<input type="datetime-local" value={rotation.rotatesAt} onChange={(event) => setRotation({ ...rotation, rotatesAt: event.target.value })} className="block w-full rounded border border-healthcare-border bg-healthcare-surface px-1 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" /></label>
        <label className="text-xs text-healthcare-text-secondary">Overlap ends<input type="datetime-local" value={rotation.overlapEndsAt} onChange={(event) => setRotation({ ...rotation, overlapEndsAt: event.target.value })} className="block w-full rounded border border-healthcare-border bg-healthcare-surface px-1 py-1 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark" /></label>
      </div>
      <button type="button" onClick={execute} disabled={busy || !hasTarget || rotationSourceId < 1 || rotationCredentialId < 1} className="rounded-md bg-healthcare-primary px-2 py-1 text-xs font-semibold text-white disabled:opacity-50">
        {busy ? 'Executing…' : 'Execute exact approved rotation'}
      </button>
      <p className="max-w-xs text-xs text-healthcare-text-secondary">Re-enter only the fields in the approved request. A mismatch fails closed.</p>
      {error ? <p role="alert" className="max-w-xs text-xs text-healthcare-critical">{error}</p> : null}
    </div>;
  }

  return <div>
    <button type="button" onClick={execute} disabled={busy} className="rounded-md bg-healthcare-primary px-2 py-1 text-xs font-semibold text-white disabled:opacity-50">
      {busy ? 'Executing…' : 'Execute approved change'}
    </button>
    {error ? <p role="alert" className="mt-1 max-w-xs text-xs text-healthcare-critical">{error}</p> : null}
  </div>;
}

export function AuditPanel({
  data,
  canApprove,
  canManageIntegrations,
  currentUserId,
  selectedOrganizationId,
  selectedFacilityId,
  selectedSourceId,
  onRefresh,
}: {
  data: IntegrationControlPlane;
  canApprove: boolean;
  /** Execution routes require manageIntegrations; approval is a separate duty. */
  canManageIntegrations: boolean;
  currentUserId: number | null;
  selectedOrganizationId: number | null;
  selectedFacilityId: number | null;
  selectedSourceId: number | null;
  onRefresh: () => Promise<void>;
}) {
  const pending = data.governedChanges.filter((change) => change.status === 'pending');
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Metric label="Provenance Records" value={data.audit.provenanceRecords} />
        <Metric label="Identity Links" value={data.audit.identityLinks} />
        <Metric label="Patient Merge Events" value={data.audit.patientMergeEvents} />
        <Metric label="Pending Governed Changes" value={data.counts.pendingGovernedChanges} status={data.counts.pendingGovernedChanges > 0 ? 'warning' : undefined} />
      </div>
      <Panel title="Pending Governed Approvals">
        {pending.length === 0 ? <EmptyRows label="No governed integration changes are awaiting a decision." /> : (
          <div id="governed-approvals" className="space-y-3">
            {pending.map((change) => (
              <article key={change.changeRequestUuid} className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{humanize(change.actionType)}</p>
                    <p className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{humanize(change.subjectType)} / {change.subjectId} · author User #{change.authorUserId}</p>
                    <p className="mt-0.5 font-mono text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{change.changeRequestUuid}</p>
                  </div>
                  <div className="text-right"><StatusBadge value={change.status} /><p className="mt-1 text-xs text-healthcare-text-secondary">Expires {formatTime(change.expiresAtIso)}</p></div>
                </div>
                {canApprove ? <GovernedDecisionControls
                  change={change}
                  currentUserId={currentUserId}
                  scopeMatches={(change.organizationId !== null || change.facilityId !== null)
                    && (change.organizationId === null || change.organizationId === selectedOrganizationId)
                    && (change.facilityId === null || change.facilityId === selectedFacilityId)
                    && (change.sourceId === null || change.sourceId === selectedSourceId)}
                  onRefresh={onRefresh}
                /> : <p className="mt-3 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">approveIntegrationChanges capability required to decide.</p>}
              </article>
            ))}
          </div>
        )}
      </Panel>
      <Panel title="Governed Change Ledger">
        {data.governedChanges.length === 0 ? <EmptyRows label="No governed integration changes recorded." /> : (
          <Table headings={['Request', 'Action', 'Subject', 'Author', 'Status', 'Requested', 'Expires / decided', 'Execution']}>
            {data.governedChanges.map((change) => (
              <tr key={change.changeRequestUuid}>
                <td className={`${primaryCellClass} font-mono text-xs`}>{change.changeRequestUuid}</td>
                <td className={cellClass}>{humanize(change.actionType)}</td>
                <td className={cellClass}>{humanize(change.subjectType)} / {change.subjectId}</td>
                <td className={cellClass}>User #{change.authorUserId}</td>
                <td className={cellClass}><StatusBadge value={change.status} /></td>
                <td className={cellClass}>{formatTime(change.requestedAtIso)}</td>
                <td className={cellClass}>{formatTime(change.decidedAtIso ?? change.expiresAtIso)}</td>
                <td className={cellClass}>{change.status === 'approved' && !canManageIntegrations ? 'Approved, not executed' : <GovernedExecutionControl
                  change={change}
                  scopeMatches={(change.organizationId !== null || change.facilityId !== null)
                    && (change.organizationId === null || change.organizationId === selectedOrganizationId)
                    && (change.facilityId === null || change.facilityId === selectedFacilityId)
                    && (change.sourceId === null || change.sourceId === selectedSourceId)}
                  onRefresh={onRefresh}
                />}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="Configuration Changes">
        {data.configurationAudits.length === 0 ? <EmptyRows label="No configuration changes recorded." /> : (
          <Table headings={['ID', 'Action', 'Entity', 'Key', 'Actor', 'Correlation', 'Created']}>
            {data.configurationAudits.map((audit) => (
              <tr key={audit.auditId}>
                <td className={`${primaryCellClass} tabular-nums`}>#{audit.auditId}</td>
                <td className={cellClass}><StatusBadge value={audit.action} /></td>
                <td className={cellClass}>{humanize(audit.entityType)}{audit.entityId ? ` #${audit.entityId}` : ''}</td>
                <td className={cellClass}>{audit.entityKey ?? 'Not set'}</td>
                <td className={cellClass}>{audit.actorUserId ? `User #${audit.actorUserId}` : 'System'}</td>
                <td className={`${cellClass} font-mono text-xs`}>{audit.correlationId}</td>
                <td className={cellClass}>{formatTime(audit.createdAtIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="Projection Errors">
        {data.projectionErrors.length === 0 ? <EmptyRows label="No projection errors recorded." /> : (
          <Table headings={['ID', 'Projector', 'Error Code', 'Status', 'Created']}>
            {data.projectionErrors.map((error) => (
              <tr key={error.projectionErrorId}>
                <td className={`${primaryCellClass} tabular-nums`}>#{error.projectionErrorId}</td>
                <td className={cellClass}>{error.projectorKey}</td>
                <td className={cellClass}>{humanize(error.errorCode)}</td>
                <td className={cellClass}><StatusBadge value={error.status} /></td>
                <td className={cellClass}>{formatTime(error.createdAtIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
