import PageContentLayout from '@/Components/Common/PageContentLayout';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import AdminScopeSelector from '@/Components/Admin/AdminScopeSelector';
import { useIntegrationControlPlane } from '@/features/integrations/hooks';
import type { IntegrationControlPlane } from '@/features/integrations/api';
import type { PageProps } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { Activity, ArrowRightLeft, Cable, Database, FileWarning, HeartPulse, History, KeyRound, Network, RefreshCcw, Send, ShieldCheck } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { FhirPanel } from '@/Components/Integrations/ControlPlane/FhirPanel';
import { AuditPanel } from '@/Components/Integrations/ControlPlane/GovernancePanels';
import { DeadLettersPanel, Hl7Panel, MappingsPanel, OutboundPanel, RunsPanel } from '@/Components/Integrations/ControlPlane/MessagePanels';
import { ObservabilityPanel } from '@/Components/Integrations/ControlPlane/ObservabilityPanels';
import { ApplicationsPanel, CredentialsPanel, OverviewPanel, SourcesPanel } from '@/Components/Integrations/ControlPlane/SourcePanels';
import { StatusBadge, formatTime } from '@/Components/Integrations/ControlPlane/primitives';

type TabId =
  | 'overview'
  | 'observability'
  | 'sources'
  | 'fhir'
  | 'hl7'
  | 'applications'
  | 'mappings'
  | 'runs'
  | 'dead-letters'
  | 'outbound'
  | 'credentials'
  | 'audit';

const tabs: { id: TabId; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'observability', label: 'SLOs & Health', icon: HeartPulse },
  { id: 'sources', label: 'Source Systems', icon: Database },
  { id: 'fhir', label: 'FHIR R4 / SMART', icon: HeartPulse },
  { id: 'hl7', label: 'HL7 v2 Interfaces', icon: Cable },
  { id: 'applications', label: 'Transactional Apps', icon: Network },
  { id: 'mappings', label: 'Mappings', icon: ArrowRightLeft },
  { id: 'runs', label: 'Runs & Watermarks', icon: History },
  { id: 'dead-letters', label: 'Dead Letters', icon: FileWarning },
  { id: 'outbound', label: 'Outbound', icon: Send },
  { id: 'credentials', label: 'Credentials', icon: KeyRound },
  { id: 'audit', label: 'Audit', icon: ShieldCheck },
];

function initialTab(): TabId {
  if (typeof window === 'undefined') return 'overview';
  const candidate = new URLSearchParams(window.location.search).get('tab');
  return tabs.some(({ id }) => id === candidate) ? candidate as TabId : 'overview';
}

function ActivePanel({ tab, data, canApprove, canManageIntegrations, canOperateIntegrations, currentUserId, selectedOrganizationId, selectedFacilityId, selectedSourceId, hasFacilityScope, onRefresh }: { tab: TabId; data: IntegrationControlPlane; canApprove: boolean; canManageIntegrations: boolean; canOperateIntegrations: boolean; currentUserId: number | null; selectedOrganizationId: number | null; selectedFacilityId: number | null; selectedSourceId: number | null; hasFacilityScope: boolean; onRefresh: () => Promise<void> }) {
  switch (tab) {
    case 'observability': return <ObservabilityPanel selectedSourceId={selectedSourceId} canOperateIntegrations={canOperateIntegrations} />;
    case 'sources': return <SourcesPanel data={data} selectedSourceId={selectedSourceId} hasFacilityScope={hasFacilityScope} canOperateIntegrations={canOperateIntegrations} />;
    case 'fhir': return <FhirPanel data={data} selectedSourceId={selectedSourceId} canManageIntegrations={canManageIntegrations} />;
    case 'hl7': return <Hl7Panel data={data} selectedSourceId={selectedSourceId} />;
    case 'applications': return <ApplicationsPanel data={data} />;
    case 'mappings': return <MappingsPanel data={data} />;
    case 'runs': return <RunsPanel data={data} />;
    case 'dead-letters': return <DeadLettersPanel data={data} selectedSourceId={selectedSourceId} />;
    case 'outbound': return <OutboundPanel data={data} />;
    case 'credentials': return <CredentialsPanel data={data} selectedSourceId={selectedSourceId} />;
    case 'audit': return <AuditPanel data={data} canApprove={canApprove} canManageIntegrations={canManageIntegrations} currentUserId={currentUserId} selectedOrganizationId={selectedOrganizationId} selectedFacilityId={selectedFacilityId} selectedSourceId={selectedSourceId} onRefresh={onRefresh} />;
    default: return <OverviewPanel data={data} />;
  }
}

export default function IntegrationsIndex() {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const controlPlane = useIntegrationControlPlane();
  const page = usePage<PageProps>();
  const canApprove = page.props.auth.can?.approve_integration_changes === true;
  const canManageIntegrations = page.props.auth.can?.manage_integrations === true;
  const canOperateIntegrations = page.props.auth.can?.operate_integrations === true;
  const currentUserId = page.props.auth.user?.id ?? null;
  const selectedOrganizationId = page.props.adminScope?.current?.organization.id ?? null;
  const selectedFacilityId = page.props.adminScope?.current?.facility?.id ?? null;
  const selectedSourceId = page.props.adminScope?.current?.source?.id ?? null;

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      router.replace({
        url: `${url.pathname}${url.search}${url.hash}`,
        preserveScroll: true,
        preserveState: true,
      });
    }
  };

  const headerControls = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <AdminScopeSelector />
      <button
        type="button"
        title="Refresh integration status"
        aria-label="Refresh integration status"
        onClick={() => controlPlane.refetch()}
        disabled={controlPlane.isFetching}
        className="inline-flex size-9 items-center justify-center rounded-md border border-healthcare-border text-healthcare-text-primary transition hover:bg-healthcare-hover disabled:cursor-not-allowed disabled:opacity-50 dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
      >
        <RefreshCcw className={`size-4 ${controlPlane.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <DashboardLayout>
      <Head title="Integrations" />
      <PageContentLayout
        title="Integrations"
        subtitle="Enterprise interfaces, message flow, source health, credentials, and governed writeback"
        headerContent={headerControls}
      >
        {controlPlane.isLoading ? (
          <div className="rounded-md border border-healthcare-border p-8 text-center text-sm/[18px] text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
            Loading integration control plane...
          </div>
        ) : controlPlane.isError || !controlPlane.data ? (
          <div role="alert" className="rounded-md border border-healthcare-critical/40 bg-healthcare-critical/10 p-4 text-healthcare-critical dark:text-healthcare-critical-dark">
            <div className="font-semibold">Integration status is unavailable.</div>
            <button type="button" onClick={() => controlPlane.refetch()} className="mt-3 inline-flex items-center gap-2 rounded-md border border-healthcare-critical/40 px-3 py-1.5 text-sm/[18px] font-semibold">
              <RefreshCcw className="size-4" aria-hidden="true" /> Retry
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className={`rounded-md border px-3 py-2 text-xs/[16px] ${selectedSourceId
              ? 'border-healthcare-success/30 bg-healthcare-success/10 text-healthcare-success dark:text-healthcare-success-dark'
              : 'border-healthcare-warning/40 bg-healthcare-warning/10 text-healthcare-warning dark:text-healthcare-warning-dark'}`}>
              Read summaries are capability-wide. Mutations are constrained to the explicitly selected organization, facility, and source; global roles do not bypass this selection.
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-healthcare-border pb-3 dark:border-healthcare-border-dark">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={controlPlane.data.status} />
                <span className="text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  Observed {formatTime(controlPlane.data.generatedAtIso)}
                </span>
              </div>
              <span className="text-xs/[16px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                {controlPlane.data.counts.activeSources} active of {controlPlane.data.counts.sources} sources
              </span>
            </div>

            <div role="tablist" aria-label="Integration administration" className="flex flex-wrap gap-1 border-b border-healthcare-border pb-2 dark:border-healthcare-border-dark">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => selectTab(id)}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-md px-3 py-1.5 text-sm/[18px] font-medium transition ${activeTab === id
                    ? 'bg-healthcare-primary text-white'
                    : 'text-healthcare-text-secondary hover:bg-healthcare-hover dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-hover-dark'}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            <div role="tabpanel"><ActivePanel tab={activeTab} data={controlPlane.data} canApprove={canApprove} canManageIntegrations={canManageIntegrations} canOperateIntegrations={canOperateIntegrations} currentUserId={currentUserId} selectedOrganizationId={selectedOrganizationId} selectedFacilityId={selectedFacilityId} selectedSourceId={selectedSourceId} hasFacilityScope={selectedFacilityId !== null} onRefresh={async () => { await controlPlane.refetch(); }} /></div>
          </div>
        )}
      </PageContentLayout>
    </DashboardLayout>
  );
}
