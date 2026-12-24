import { usePreviewIntegrationReplay, useRequestIntegrationReplay, useQueueIntegrationHealthCheck, useQueueIntegrationReplay } from '@/features/integrations/hooks';
import type { IntegrationControlPlane, IntegrationReplayInput } from '@/features/integrations/api';
import { History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SourceTable } from './SourcePanels';
import { ActionButton, EmptyRows, Metric, Panel, StatusBadge, Table, cellClass, formatTime, humanize, localDateTime, primaryCellClass } from './primitives';

export function Hl7Panel({ data, selectedSourceId }: { data: IntegrationControlPlane; selectedSourceId: number | null }) {
  const hl7Sources = data.sources.filter((source) => source.interfaceType.toLowerCase().includes('hl7'));
  const healthCheck = useQueueIntegrationHealthCheck();
  return (
    <div className="space-y-5">
      <Panel title="Interface Engine Boundary">
        {data.hl7Interfaces.length === 0 ? <EmptyRows label="No HL7 v2 interface engine boundary configured." /> : (
          <Table headings={['Engine', 'Type', 'Environment', 'Status']}>
            {data.hl7Interfaces.map((item) => (
              <tr key={item.interfaceEngineId}>
                <td className={primaryCellClass}>{item.label}</td>
                <td className={cellClass}>{humanize(item.engineType)}</td>
                <td className={cellClass}>{humanize(item.environment)}</td>
                <td className={cellClass}><StatusBadge value={item.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="HL7 v2 Sources"><SourceTable sources={hl7Sources} /></Panel>
      <Panel title="Ingress Health Controls">
        {hl7Sources.length === 0 ? <EmptyRows label="No HL7 v2 source is configured for a protocol check." /> : (
          <div className="space-y-2">
            {hl7Sources.map((source) => (
              <div key={source.sourceId} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark">
                <div>
                  <div className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{source.sourceName}</div>
                  <div className="text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Protocol: {humanize(source.protocolHealthStatus)} · checked {formatTime(source.protocolHealthCheckedAtIso)}</div>
                </div>
                <ActionButton disabled={healthCheck.isPending || selectedSourceId !== source.sourceId} onClick={() => healthCheck.mutate(source.sourceId)}>Check boundary</ActionButton>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

export function MappingsPanel({ data }: { data: IntegrationControlPlane }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Terminology Maps" value={data.counts.terminologyMaps} />
        <Metric label="Approved" value={data.mappings.approved} />
        <Metric label="Pending Review" value={data.mappings.pendingReview} status={data.mappings.pendingReview ? 'warning' : undefined} />
      </div>
      <Panel title="Mapping Inventory">
        {data.mappings.byType.length === 0 ? <EmptyRows label="No terminology mappings configured." /> : (
          <Table headings={['Map Type', 'Mappings']}>
            {data.mappings.byType.map((mapping) => (
              <tr key={mapping.mapType}>
                <td className={primaryCellClass}>{humanize(mapping.mapType)}</td>
                <td className={`${cellClass} tabular-nums`}>{mapping.count}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

export function RunsPanel({ data }: { data: IntegrationControlPlane }) {
  return (
    <div className="space-y-5">
      <Panel title="Recent Runs">
        {data.runs.length === 0 ? <EmptyRows label="No ingest runs recorded." /> : (
          <Table headings={['Source', 'Connector', 'Type', 'Status', 'Started', 'Received', 'Succeeded', 'Failed']}>
            {data.runs.map((run) => (
              <tr key={run.runId}>
                <td className={primaryCellClass}>{run.sourceName}</td>
                <td className={cellClass}>{run.connectorKey}</td>
                <td className={cellClass}>{humanize(run.runType)}</td>
                <td className={cellClass}><StatusBadge value={run.status} /></td>
                <td className={cellClass}>{formatTime(run.startedAtIso)}</td>
                <td className={`${cellClass} tabular-nums`}>{run.messagesReceived}</td>
                <td className={`${cellClass} tabular-nums`}>{run.messagesSucceeded}</td>
                <td className={`${cellClass} tabular-nums`}>{run.messagesFailed}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="Watermarks">
        {data.watermarks.length === 0 ? <EmptyRows label="No connector watermarks recorded." /> : (
          <Table headings={['Source', 'Connector', 'Scope', 'Kind', 'Cursor', 'Last Success']}>
            {data.watermarks.map((watermark) => (
              <tr key={watermark.watermarkId}>
                <td className={primaryCellClass}>{watermark.sourceName}</td>
                <td className={cellClass}>{watermark.connectorKey}</td>
                <td className={cellClass}>{watermark.scopeKeyConfigured ? `${watermark.scopeType}: scoped` : watermark.scopeType}</td>
                <td className={cellClass}>{humanize(watermark.watermarkKind)}</td>
                <td className={cellClass}>{watermark.cursorStored ? 'Stored' : 'Missing'}</td>
                <td className={cellClass}>{formatTime(watermark.lastSuccessAtIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

export function DeadLettersPanel({ data, selectedSourceId }: { data: IntegrationControlPlane; selectedSourceId: number | null }) {
  const preview = usePreviewIntegrationReplay();
  const requestReplay = useRequestIntegrationReplay();
  const replay = useQueueIntegrationReplay();
  const [sourceId, setSourceId] = useState(selectedSourceId?.toString() ?? '');
  const [from, setFrom] = useState(() => localDateTime(new Date(Date.now() - 24 * 60 * 60 * 1000)));
  const [to, setTo] = useState(() => localDateTime(new Date()));
  const [reason, setReason] = useState('');
  const [changeRequestUuid, setChangeRequestUuid] = useState('');
  const [previewedInput, setPreviewedInput] = useState<IntegrationReplayInput | null>(null);
  const replayInput = (): IntegrationReplayInput => ({
    source_id: Number(sourceId),
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    limit: 500,
  });
  const resetReplayScope = () => {
    setPreviewedInput(null);
    preview.reset();
    replay.reset();
  };
  useEffect(() => {
    setSourceId(selectedSourceId?.toString() ?? '');
    setPreviewedInput(null);
    setChangeRequestUuid('');
    preview.reset();
    requestReplay.reset();
    replay.reset();
  }, [selectedSourceId]);
  const selectedSources = selectedSourceId ? data.sources.filter((source) => source.sourceId === selectedSourceId) : [];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Open Dead Letters" value={data.counts.openDeadLetters} status={data.counts.openDeadLetters ? 'critical' : undefined} />
        <Metric label="Projection Errors" value={data.counts.openProjectionErrors} status={data.counts.openProjectionErrors ? 'critical' : undefined} />
        <Metric label="Replay Jobs" value={data.counts.replayJobs} />
      </div>
      <Panel title="Dead Letter Queue">
        {data.deadLetters.length === 0 ? <EmptyRows label="No dead letters recorded." /> : (
          <Table headings={['ID', 'Source', 'Stage', 'Reason', 'Status', 'Created', 'Replayed']}>
            {data.deadLetters.map((item) => (
              <tr key={item.deadLetterId}>
                <td className={`${primaryCellClass} tabular-nums`}>#{item.deadLetterId}</td>
                <td className={cellClass}>{item.sourceName ?? 'Unknown source'}</td>
                <td className={cellClass}>{humanize(item.failureStage)}</td>
                <td className={cellClass}>{humanize(item.reasonCode)}</td>
                <td className={cellClass}><StatusBadge value={item.status} /></td>
                <td className={cellClass}>{formatTime(item.createdAtIso)}</td>
                <td className={cellClass}>{formatTime(item.replayedAtIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="Canonical Projection Replay">
        <div className="grid gap-3 rounded-md border border-healthcare-border p-3 md:grid-cols-4 dark:border-healthcare-border-dark">
          <label className="text-xs/[16px] font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Source
            <select value={sourceId} onChange={(event) => { setSourceId(event.target.value); resetReplayScope(); }} className="mt-1 block min-h-9 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2 text-sm/[18px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark">
              <option value="">Select an active source scope</option>
              {selectedSources.map((source) => <option key={source.sourceId} value={source.sourceId}>{source.sourceName}</option>)}
            </select>
          </label>
          <label className="text-xs/[16px] font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            From
            <input type="datetime-local" value={from} onChange={(event) => { setFrom(event.target.value); resetReplayScope(); }} className="mt-1 block min-h-9 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2 text-sm/[18px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark" />
          </label>
          <label className="text-xs/[16px] font-semibold text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            To
            <input type="datetime-local" value={to} onChange={(event) => { setTo(event.target.value); resetReplayScope(); }} className="mt-1 block min-h-9 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2 text-sm/[18px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark" />
          </label>
          <div className="flex items-end gap-2">
            <ActionButton disabled={preview.isPending || !sourceId || !from || !to} onClick={() => { const input = replayInput(); preview.mutate(input, { onSuccess: () => setPreviewedInput(input) }); }}>Preview</ActionButton>
          </div>
          <label className="text-xs/[16px] font-semibold text-healthcare-text-secondary md:col-span-3 dark:text-healthcare-text-secondary-dark">
            Governed reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={500} placeholder="10–500 characters; no PHI or credentials" className="mt-1 block min-h-9 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2 text-sm/[18px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark" />
          </label>
          <div className="flex items-end">
            <ActionButton disabled={requestReplay.isPending || !previewedInput || !preview.data || preview.data.eligibleEvents === 0 || reason.trim().length < 10} onClick={() => requestReplay.mutate({ input: previewedInput!, reason: reason.trim() }, { onSuccess: (result) => setChangeRequestUuid(result.changeRequestUuid) })}>Request approval</ActionButton>
          </div>
          <label className="text-xs/[16px] font-semibold text-healthcare-text-secondary md:col-span-3 dark:text-healthcare-text-secondary-dark">
            Approved change request UUID
            <input value={changeRequestUuid} onChange={(event) => setChangeRequestUuid(event.target.value.trim())} placeholder="Paste the independently approved request UUID" className="mt-1 block min-h-9 w-full rounded-md border border-healthcare-border bg-healthcare-surface px-2 font-mono text-sm/[18px] text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark" />
          </label>
          <div className="flex items-end">
            <ActionButton disabled={replay.isPending || replay.isSuccess || !previewedInput || !preview.data || preview.data.eligibleEvents === 0 || !changeRequestUuid} onClick={() => replay.mutate({ input: previewedInput!, changeRequestUuid, idempotencyKey: globalThis.crypto?.randomUUID?.() ?? `replay-${Date.now()}` })}>Queue approved replay</ActionButton>
          </div>
        </div>
        <p className="mt-2 text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Only pending or failed RTDC canonical projections are eligible. Preview is read-only; already-projected events are excluded.</p>
        {preview.data && <p role="status" className="mt-2 text-sm/[18px] text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{preview.data.eligibleEvents} eligible of {preview.data.totalMatchingEvents} matching events{preview.data.truncated ? ' (bounded by the replay limit)' : ''}.</p>}
        {requestReplay.isSuccess && <p role="status" className="mt-2 text-sm/[18px] text-healthcare-warning dark:text-healthcare-warning-dark">Approval request {requestReplay.data.changeRequestUuid} is awaiting an independent decision.</p>}
        {replay.isSuccess && <p role="status" className="mt-2 text-sm/[18px] text-healthcare-success dark:text-healthcare-success-dark">Replay #{replay.data.replayJobId} was queued with an idempotency key.</p>}
        {(preview.isError || requestReplay.isError || replay.isError) && <p role="alert" className="mt-2 text-sm/[18px] text-healthcare-critical dark:text-healthcare-critical-dark">The replay workflow was rejected. Check scope, step-up, independent approval, and the seven-day window.</p>}
      </Panel>
      <Panel title="Replay History">
        {data.replayJobs.length === 0 ? <EmptyRows label="No replay jobs recorded." /> : (
          <Table headings={['ID', 'Type', 'Status', 'Replayed', 'Failed', 'Created']}>
            {data.replayJobs.map((job) => (
              <tr key={job.replayJobId}>
                <td className={`${primaryCellClass} tabular-nums`}>#{job.replayJobId}</td>
                <td className={cellClass}>{humanize(job.replayType)}</td>
                <td className={cellClass}><StatusBadge value={job.status} /></td>
                <td className={`${cellClass} tabular-nums`}>{job.eventsReplayed}</td>
                <td className={`${cellClass} tabular-nums`}>{job.eventsFailed}</td>
                <td className={cellClass}>{formatTime(job.createdAtIso)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

export function OutboundPanel({ data }: { data: IntegrationControlPlane }) {
  return (
    <Panel title="Approval-Gated Writeback">
      {data.writebackDrafts.length === 0 ? <EmptyRows label="No writeback drafts recorded." /> : (
        <Table headings={['ID', 'Target', 'Resource', 'Draft Type', 'Status', 'Approval', 'Created', 'Sent']}>
          {data.writebackDrafts.map((draft) => (
            <tr key={draft.writebackDraftId}>
              <td className={`${primaryCellClass} tabular-nums`}>#{draft.writebackDraftId}</td>
              <td className={cellClass}>{draft.targetSystem}</td>
              <td className={cellClass}>{draft.resourceType}</td>
              <td className={cellClass}>{humanize(draft.draftType)}</td>
              <td className={cellClass}><StatusBadge value={draft.status} /></td>
              <td className={cellClass}>{draft.approvalId ? `#${draft.approvalId}` : 'Missing'}</td>
              <td className={cellClass}>{formatTime(draft.createdAtIso)}</td>
              <td className={cellClass}>{formatTime(draft.sentAtIso)}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}
