import { CredentialConfiguration, EndpointConfiguration, SourceConfiguration } from '@/Components/Integrations/ConfigurationForms';
import { CredentialAuthorityConsole, NetworkRouteConfiguration } from '@/Components/Integrations/CredentialNetworkGovernance';
import type { IntegrationControlPlane, IntegrationSource } from '@/features/integrations/api';
import { Network } from 'lucide-react';
import { formatDurationMinutes } from '@/lib/duration';
import { StatusFacetsPanel } from './ObservabilityPanels';
import { EmptyRows, Flag, Metric, Panel, StatusBadge, Table, cellClass, formatTime, humanize, primaryCellClass } from './primitives';

export function SourceTable({ sources }: { sources: IntegrationSource[] }) {
  if (sources.length === 0) return <EmptyRows label="No integration sources configured." />;
  return (
    <Table headings={['Source', 'Interface', 'Environment', 'Health', 'Last observed', 'Messages', 'Dead letters', 'Governance']}>
      {sources.map((source) => (
        <tr key={source.sourceId}>
          <td className={primaryCellClass}>
            <div>{source.sourceName}</div>
            <div className="text-xs/[16px] font-normal text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{source.vendor ?? source.systemClass}</div>
          </td>
          <td className={cellClass}>{humanize(source.interfaceType)}</td>
          <td className={cellClass}>{humanize(source.environment)}</td>
          <td className={cellClass}>
            <StatusBadge value={source.healthStatus} />
            <div className="mt-1 text-xs/[16px]">
              SLO: {humanize(source.observabilityStatus)} · {source.sloSummary.met} met / {source.sloSummary.breached} breached / {source.sloSummary.unknown} unknown
            </div>
            {source.openSloBreaches > 0 ? <div className="text-xs/[16px] text-healthcare-critical dark:text-healthcare-critical-dark">{source.openSloBreaches} open breach{source.openSloBreaches === 1 ? '' : 'es'}</div> : null}
          </td>
          <td className={cellClass}>{formatTime(source.healthObservedAtIso ?? source.lastObservedAtIso)}</td>
          <td className={`${cellClass} tabular-nums`}>{source.counts.inboundMessages}</td>
          <td className={`${cellClass} tabular-nums`}>{source.counts.openDeadLetters}</td>
          <td className={cellClass}>
            <div className="flex flex-wrap gap-1">
              <Flag enabled={source.phiAllowed} label="PHI" />
              <span className="rounded-md border border-healthcare-border px-2 py-0.5 text-xs/[16px] dark:border-healthcare-border-dark">BAA: {humanize(source.baaStatus)}</span>
            </div>
          </td>
        </tr>
      ))}
    </Table>
  );
}

export function OverviewPanel({ data }: { data: IntegrationControlPlane }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Metric label="Sources" value={data.counts.sources} />
        <Metric label="Healthy" value={data.counts.healthySources} />
        <Metric label="Degraded" value={data.counts.degradedSources} status={data.counts.degradedSources ? 'warning' : undefined} />
        <Metric label="Stale" value={data.counts.staleSources} status={data.counts.staleSources ? 'critical' : undefined} />
        <Metric label="Open Dead Letters" value={data.counts.openDeadLetters} status={data.counts.openDeadLetters ? 'critical' : undefined} />
        <Metric label="Projection Backlog" value={data.counts.pendingProjectionEvents} status={data.counts.pendingProjectionEvents ? 'warning' : undefined} />
        <Metric label="Open SLO Breaches" value={data.counts.openSloBreaches} status={data.counts.openSloBreaches ? 'critical' : undefined} />
      </div>
      <Panel title="Source Health" actions={<span className="text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Stale after {formatDurationMinutes(data.freshnessPolicy.staleAfterMinutes)}</span>}>
        <SourceTable sources={data.sources} />
      </Panel>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <Metric label="Ingest Runs" value={data.counts.ingestRuns} />
        <Metric label="Inbound Messages" value={data.counts.inboundMessages} />
        <Metric label="Canonical Events" value={data.counts.canonicalEvents} />
        <Metric label="Open Projection Errors" value={data.counts.openProjectionErrors} status={data.counts.openProjectionErrors ? 'critical' : undefined} />
        <Metric label="Queued Jobs" value={data.counts.queuedJobs} status={data.counts.queuedJobs > 100 ? 'warning' : undefined} />
        <Metric label="Failed Queue Jobs" value={data.counts.failedQueueJobs} status={data.counts.failedQueueJobs ? 'critical' : undefined} />
      </div>
    </div>
  );
}

export function SourcesPanel({ data, selectedSourceId, hasFacilityScope, canOperateIntegrations }: { data: IntegrationControlPlane; selectedSourceId: number | null; hasFacilityScope: boolean; canOperateIntegrations: boolean }) {
  return (
    <div className="space-y-5">
      <Panel title="Source Administration"><SourceConfiguration data={data} selectedSourceId={selectedSourceId} hasFacilityScope={hasFacilityScope} /></Panel>
      <Panel title="Status Facets"><StatusFacetsPanel selectedSourceId={selectedSourceId} canOperateIntegrations={canOperateIntegrations} /></Panel>
      <Panel title="Configured Sources"><SourceTable sources={data.sources} /></Panel>
      <Panel title="Endpoint Administration"><EndpointConfiguration data={data} selectedSourceId={selectedSourceId} /></Panel>
      <Panel title="Endpoint Security Posture">
        {data.endpoints.length === 0 ? <EmptyRows label="No endpoints configured." /> : (
          <Table headings={['Source', 'Endpoint', 'Authentication', 'TLS', 'URL', 'State']}>
            {data.endpoints.map((endpoint) => (
              <tr key={endpoint.endpointId}>
                <td className={primaryCellClass}>{endpoint.sourceName}</td>
                <td className={cellClass}>{humanize(endpoint.endpointType)}</td>
                <td className={cellClass}>{humanize(endpoint.authType)}</td>
                <td className={cellClass}>{humanize(endpoint.tlsMode)}</td>
                <td className={cellClass}>{endpoint.urlConfigured ? 'Configured' : 'Missing'}</td>
                <td className={cellClass}><StatusBadge value={endpoint.isActive ? 'active' : 'disabled'} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

export function ApplicationsPanel({ data }: { data: IntegrationControlPlane }) {
  return (
    <div className="space-y-5">
      <Panel title="Transactional Coverage">
        <Table headings={['Priority', 'Application Family', 'Protocols', 'Operational Value']}>
          {data.connectorFamilies.map((family) => (
            <tr key={family.family}>
              <td className={`${cellClass} tabular-nums`}>P{family.priority}</td>
              <td className={primaryCellClass}>{family.family}</td>
              <td className={cellClass}>{family.protocols.join(', ')}</td>
              <td className={`${cellClass} whitespace-normal`}>{family.operationalValue}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Connector Templates">
        {data.templates.playbooks.length === 0 ? <EmptyRows label="No connector templates loaded." /> : (
          <Table headings={['Vendor', 'System Class', 'Status', 'Capabilities']}>
            {data.templates.playbooks.map((template) => (
              <tr key={template.vendorKey}>
                <td className={primaryCellClass}>{template.label}</td>
                <td className={cellClass}>{humanize(template.systemClass)}</td>
                <td className={cellClass}><StatusBadge value={template.status} /></td>
                <td className={cellClass}>{Object.keys(template.capabilities).map(humanize).join(', ') || 'None'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}

export function CredentialsPanel({ data, selectedSourceId }: { data: IntegrationControlPlane; selectedSourceId: number | null }) {
  return (
    <div className="space-y-5">
      <Panel title="Reference Administration"><CredentialConfiguration data={data} selectedSourceId={selectedSourceId} /></Panel>
      <Panel title="Provider, Rotation, and Certificate Authority"><CredentialAuthorityConsole data={data} selectedSourceId={selectedSourceId} /></Panel>
      <Panel title="Outbound Network Authority"><NetworkRouteConfiguration data={data} selectedSourceId={selectedSourceId} /></Panel>
      <Panel title="Credential and Certificate References">
      {data.credentials.length === 0 ? <EmptyRows label="No credential references configured." /> : (
        <Table headings={['Source', 'Credential', 'Type', 'State', 'Validation', 'Provider', 'Certificate', 'Rotation', 'Expiry']}>
          {data.credentials.map((credential) => (
            <tr key={credential.credentialId}>
              <td className={primaryCellClass}>{credential.sourceName}</td>
              <td className={cellClass}>{credential.credentialKey}</td>
              <td className={cellClass}>{humanize(credential.credentialType)}</td>
              <td className={cellClass}><StatusBadge value={credential.status} /></td>
              <td className={cellClass}><StatusBadge value={credential.validationStatus} /></td>
              <td className={cellClass}>{credential.secretProviderScheme ?? credential.certificateProviderScheme ?? 'Missing'}</td>
              <td className={cellClass}>{credential.certificateReferenceConfigured ? `${credential.certificateChainLength ?? 'Unobserved'} cert(s)` : 'Not configured'}</td>
              <td className={cellClass}>{humanize(credential.rotationState)}</td>
              <td className={cellClass}>{formatTime(credential.expiresAtIso ?? credential.certificateExpiresAtIso)}</td>
            </tr>
          ))}
        </Table>
      )}
      </Panel>
    </div>
  );
}
