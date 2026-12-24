import { useSourceObservability, useCollectSourceObservation, useAcknowledgeSloBreach, useEscalateSloBreach, useLinkSloBreachIncident, useReviewSloBreach, useSourceStatusFacets, useRecordConformanceFacet, useRecordContractFacet, useRecordIncidentFacet } from '@/features/integrations/hooks';
import type { SourceObservabilitySnapshot } from '@/features/integrations/api';
import { History } from 'lucide-react';
import { useState } from 'react';
import { ActionButton, EmptyRows, Metric, Panel, StatusBadge, Table, cellClass, formatTime, humanize, primaryCellClass } from './primitives';

export function ObservabilityPanel({
  selectedSourceId,
  canOperateIntegrations,
}: {
  selectedSourceId: number | null;
  canOperateIntegrations: boolean;
}) {
  const observability = useSourceObservability(selectedSourceId);
  const collectObservation = useCollectSourceObservation();
  if (selectedSourceId === null) {
    return <EmptyRows label="Select an exact organization, facility, and source scope to inspect its SLO history." />;
  }
  if (observability.isLoading) {
    return <EmptyRows label="Loading source SLO history…" />;
  }
  if (observability.isError || !observability.data) {
    return <div role="alert" className="rounded-md border border-healthcare-critical/40 bg-healthcare-critical/10 p-4 text-sm text-healthcare-critical dark:text-healthcare-critical-dark">Source observability history is unavailable.</div>;
  }

  const { current, openBreaches, history } = observability.data;
  const queue = current?.queueState ?? {};
  const runtime = current?.runtimeState ?? {};
  const circuit = typeof runtime.circuitBreaker === 'object' && runtime.circuitBreaker !== null
    ? runtime.circuitBreaker as Record<string, unknown>
    : {};
  const rateLimit = typeof runtime.rateLimit === 'object' && runtime.rateLimit !== null
    ? runtime.rateLimit as Record<string, unknown>
    : {};
  const retryBudget = typeof runtime.retryBudget === 'object' && runtime.retryBudget !== null
    ? runtime.retryBudget as Record<string, unknown>
    : {};

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm/[18px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Observations are append-only and PHI-free. Missing measurements remain unknown; planned maintenance can suppress notification delivery but does not erase a breach.
        </p>
        {canOperateIntegrations ? (
          <ActionButton
            disabled={collectObservation.isPending}
            onClick={() => collectObservation.mutate(selectedSourceId, { onSuccess: () => observability.refetch() })}
          >
            {collectObservation.isPending ? 'Observing…' : 'Observe now'}
          </ActionButton>
        ) : <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">operateIntegrations capability required</span>}
      </div>

      {current ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Met SLOs" value={current.summary.met ?? 0} />
            <Metric label="Breached SLOs" value={current.summary.breached ?? 0} status={(current.summary.breached ?? 0) > 0 ? 'critical' : undefined} />
            <Metric label="Unknown SLOs" value={current.summary.unknown ?? 0} status={(current.summary.unknown ?? 0) > 0 ? 'warning' : undefined} />
            <Metric label="Open Breaches" value={openBreaches.length} status={openBreaches.length > 0 ? 'critical' : undefined} />
          </div>
          <Panel title="Current Source Truth" actions={<StatusBadge value={current.stale ? 'stale' : current.status} />}>
            <dl className="grid gap-3 rounded-md border border-healthcare-border p-3 text-sm md:grid-cols-2 xl:grid-cols-4 dark:border-healthcare-border-dark">
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Observed</dt><dd>{formatTime(current.observedAtIso)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Fresh until</dt><dd>{formatTime(current.freshUntilIso)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Protocol</dt><dd>{humanize(current.protocolStatus)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Maintenance</dt><dd>{current.maintenanceActive ? 'Active; notification suppressed' : 'Inactive'}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Backpressure</dt><dd>{humanize(String(queue.backpressureStatus ?? 'unknown'))}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Source queue depth</dt><dd>{String(queue.sourceActiveRunDepth ?? 'Unknown')}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Circuit breaker</dt><dd>{humanize(String(circuit.state ?? 'unknown'))}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Rate limit</dt><dd>{humanize(String(rateLimit.state ?? 'unknown'))}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Retry budget</dt><dd>{humanize(String(retryBudget.state ?? 'unknown'))}</dd></div>
              <div className="md:col-span-2"><dt className="text-xs font-semibold uppercase text-healthcare-text-secondary">Evidence fingerprint</dt><dd className="break-all font-mono text-xs">{current.evidenceSha256}</dd></div>
            </dl>
          </Panel>
        </>
      ) : <EmptyRows label="No source health observation has been recorded yet. The scheduled collector runs every minute." />}

      <Panel title="Open SLO Breaches">
        {openBreaches.length === 0 ? <EmptyRows label="No open SLO breach is recorded for this source." /> : (
          <div className="space-y-3">
            {openBreaches.map((breach) => (
              <BreachWorkflowRow
                key={breach.breachUuid}
                sourceId={selectedSourceId}
                breach={breach}
                canOperateIntegrations={canOperateIntegrations}
                onChanged={() => observability.refetch()}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Append-only Observation History">
        {history.length === 0 ? <EmptyRows label="No observation history is available." /> : (
          <Table headings={['Observation', 'Status', 'Protocol', 'SLOs', 'Origin', 'Observed', 'Fresh until']}>
            {history.map((observation) => (
              <tr key={observation.observationUuid}>
                <td className={`${primaryCellClass} tabular-nums`}>#{observation.observationId}</td>
                <td className={cellClass}><StatusBadge value={observation.status} /></td>
                <td className={cellClass}>{humanize(observation.protocolStatus)}</td>
                <td className={cellClass}>{observation.summary.met ?? 0} met · {observation.summary.breached ?? 0} breached · {observation.summary.unknown ?? 0} unknown</td>
                <td className={cellClass}>{humanize(observation.origin)}</td>
                <td className={cellClass}>{formatTime(observation.observedAtIso)}</td>
                <td className={cellClass}>{formatTime(observation.freshUntilIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

type OpenBreach = SourceObservabilitySnapshot['openBreaches'][number];

export function BreachWorkflowRow({
  sourceId,
  breach,
  canOperateIntegrations,
  onChanged,
}: {
  sourceId: number;
  breach: OpenBreach;
  canOperateIntegrations: boolean;
  onChanged: () => void;
}) {
  const acknowledge = useAcknowledgeSloBreach();
  const escalate = useEscalateSloBreach();
  const linkIncident = useLinkSloBreachIncident();
  const review = useReviewSloBreach();
  const [incidentReference, setIncidentReference] = useState('');
  const pending = acknowledge.isPending || escalate.isPending || linkIncident.isPending || review.isPending;

  const run = (mutation: { mutate: (vars: never, opts: { onSuccess: () => void }) => void }, vars: unknown) => {
    mutation.mutate(vars as never, { onSuccess: onChanged });
  };

  return (
    <div className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{humanize(breach.metricKey)}</span>
          <StatusBadge value={breach.status} />
          {breach.acknowledged ? <StatusBadge value="acknowledged" /> : null}
          {breach.escalated ? <StatusBadge value="escalated" /> : null}
          {breach.incidentLinked ? <StatusBadge value="incident linked" /> : null}
          {breach.reviewed ? <StatusBadge value="reviewed" /> : null}
        </div>
        <span className="text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Opened {formatTime(breach.openedAtIso)} · last {formatTime(breach.lastObservedAtIso)}
        </span>
      </div>
      <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        {breach.notificationSuppressed ? 'Notification suppressed by planned maintenance.' : 'Eligible for on-call alert delivery.'}
      </p>
      {canOperateIntegrations ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActionButton disabled={pending} onClick={() => run(acknowledge, { sourceId, breachUuid: breach.breachUuid, reasonCode: 'operator_acknowledged' })}>
            Acknowledge
          </ActionButton>
          <ActionButton disabled={pending} onClick={() => run(escalate, { sourceId, breachUuid: breach.breachUuid, reasonCode: 'operator_escalated' })}>
            Escalate
          </ActionButton>
          <ActionButton disabled={pending} onClick={() => run(review, { sourceId, breachUuid: breach.breachUuid, input: { root_cause_code: 'under_review', corrective_action_code: 'pending', recurrence_risk: 'medium' } })}>
            Record review
          </ActionButton>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`incident-${breach.breachUuid}`}>Incident reference</label>
            <input
              id={`incident-${breach.breachUuid}`}
              value={incidentReference}
              onChange={(event) => setIncidentReference(event.target.value)}
              placeholder="Incident ref"
              className="w-32 rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            />
            <ActionButton
              disabled={pending || incidentReference.trim() === ''}
              onClick={() => run(linkIncident, { sourceId, breachUuid: breach.breachUuid, incidentReference: incidentReference.trim() })}
            >
              Link incident
            </ActionButton>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">operateIntegrations capability required to triage.</p>
      )}
    </div>
  );
}

function FacetBlock({ label, status, detail, tone }: { label: string; status: string; detail?: string; tone?: 'critical' | 'warning' }) {
  const toneClass = tone === 'critical'
    ? 'text-healthcare-critical dark:text-healthcare-critical-dark'
    : tone === 'warning'
      ? 'text-healthcare-warning dark:text-healthcare-warning-dark'
      : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark';
  return (
    <div className="min-w-0 rounded-md border border-healthcare-border bg-healthcare-surface p-3 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
      <div className="text-xs/[16px] font-semibold uppercase text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{label}</div>
      <div className={`mt-1 text-sm/[18px] font-semibold ${toneClass}`}>{humanize(status)}</div>
      {detail ? <div className="mt-0.5 text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{detail}</div> : null}
    </div>
  );
}

export function StatusFacetsPanel({ selectedSourceId, canOperateIntegrations }: { selectedSourceId: number | null; canOperateIntegrations: boolean }) {
  const facets = useSourceStatusFacets(selectedSourceId);
  const conformance = useRecordConformanceFacet();
  const contract = useRecordContractFacet();
  const incident = useRecordIncidentFacet();
  const [conformanceStatus, setConformanceStatus] = useState('passed');
  const [profileKey, setProfileKey] = useState('');
  const [incidentStatus, setIncidentStatus] = useState('open');
  const [reason, setReason] = useState('');

  if (selectedSourceId === null) {
    return <EmptyRows label="Select an exact organization, facility, and source scope to inspect its status facets." />;
  }
  if (facets.isLoading) {
    return <EmptyRows label="Loading source status facets…" />;
  }
  if (facets.isError || !facets.data) {
    return <div role="alert" className="rounded-md border border-healthcare-critical/40 bg-healthcare-critical/10 p-4 text-sm text-healthcare-critical dark:text-healthcare-critical-dark">Source status facets are unavailable.</div>;
  }
  const f = facets.data;
  const canSubmit = reason.trim().length >= 10;
  const selectClass = 'min-h-8 rounded-md border border-healthcare-border bg-healthcare-surface px-2 py-1 text-xs/[16px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark';

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm/[18px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
        Six independent facets: lifecycle and conformance/contract are governed, protocol health and data freshness are read-only runtime evidence, and incident status is operator-updatable. None is derived from another.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FacetBlock label="Lifecycle" status={f.lifecycle.state} detail="Governed transitions" />
        <FacetBlock label="Protocol health" status={f.protocolHealth.status} detail="Read-only runtime evidence" tone={['failed', 'degraded'].includes(f.protocolHealth.status) ? 'critical' : undefined} />
        <FacetBlock label="Data freshness" status={f.dataFreshness.stale ? 'stale' : f.dataFreshness.digestStatus} detail="Derived from watermarks" tone={f.dataFreshness.stale ? 'warning' : undefined} />
        <FacetBlock label="Conformance" status={f.conformance.status} detail={f.conformance.profileKey ? `${f.conformance.profileKey} ${f.conformance.profileVersion ?? ''}`.trim() : 'Governed'} tone={f.conformance.status === 'failed' ? 'critical' : undefined} />
        <FacetBlock label="Contract" status={f.contract.status} detail={f.contract.expired ? 'Expired' : 'Evidence-pointer only'} tone={f.contract.status === 'active' ? undefined : 'warning'} />
        <FacetBlock label="Incident" status={f.incident.status} detail="Operator-updatable" tone={['open', 'monitoring'].includes(f.incident.status) ? 'critical' : undefined} />
      </div>
      {canOperateIntegrations ? (
        <div className="space-y-3 rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Conformance
              <select className={selectClass} value={conformanceStatus} onChange={(e) => setConformanceStatus(e.target.value)}>
                {['not_started', 'in_progress', 'passed', 'failed', 'waived'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
              </select>
            </label>
            <label className="flex flex-col text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Profile key
              <input className={selectClass} value={profileKey} onChange={(e) => setProfileKey(e.target.value)} placeholder="fhir-r4-us-core" />
            </label>
            <ActionButton disabled={!canSubmit || conformance.isPending} onClick={() => conformance.mutate({ sourceId: selectedSourceId, input: { status: conformanceStatus as never, profile_key: profileKey || null, reason: reason.trim() } })}>
              Record conformance
            </ActionButton>
            <ActionButton disabled={!canSubmit || contract.isPending} onClick={() => contract.mutate({ sourceId: selectedSourceId, input: { status: 'pending', reason: reason.trim() } })}>
              Mark contract pending
            </ActionButton>
            <label className="flex flex-col text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Incident
              <select className={selectClass} value={incidentStatus} onChange={(e) => setIncidentStatus(e.target.value)}>
                {['none', 'open', 'monitoring', 'resolved'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
              </select>
            </label>
            <ActionButton disabled={!canSubmit || incident.isPending} onClick={() => incident.mutate({ sourceId: selectedSourceId, input: { status: incidentStatus as never, reason: reason.trim() } })}>
              Record incident
            </ActionButton>
          </div>
          <label className="block text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Reason (10–500 characters)
            <input className={`${selectClass} mt-1 w-full`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Record the governed rationale for this facet change." />
          </label>
        </div>
      ) : <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">operateIntegrations capability required to change governed facets</span>}
    </div>
  );
}
