import TransportLayout from './TransportLayout';
import { EncounterFilterNotice } from '@/Components/Operations/EncounterFilterNotice';
import { OperationalDataError, SourceFreshnessBanner } from '@/Components/Operations/OperationalDataState';
import { EmptyTransportState, MetricTile, sampleRequest, TransportRequestRow, typeLabels } from './components';
import {
  useAssignTransportRequest,
  useCancelTransportRequest,
  useCompleteTransportHandoff,
  useCreateTransportRequest,
  useTransportOverview,
  useTransportRequests,
  useTransportResources,
  useTransportVendors,
  useUpdateTransportStatus,
} from '@/features/transport/hooks';
import type { CompleteTransportHandoffInput, TransportOption, TransportRequest, TransportRequestType, TransportStatus } from '@/features/transport/types';
import { linkedId } from '@/lib/linkFilter';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface WorklistPageProps {
  title: string;
  subtitle: string;
  current: string;
  requestType?: TransportRequestType;
  /**
   * `dispatch` narrows the worklist to the actionable dispatch queue: pre-movement,
   * non-terminal requests awaiting assignment or launch. `default` (the implicit value
   * for Requests/Inpatient/etc.) shows the full worklist unchanged.
   */
  mode?: 'dispatch' | 'default';
  children?: ReactNode;
}

// Statuses that mean the transport has already left pickup or otherwise settled —
// these are NOT dispatchable and are excluded from the dispatch queue.
const POST_DISPATCH_STATUSES: TransportStatus[] = [
  'picked_up',
  'en_route',
  'arrived_destination',
  'handoff_started',
  'handoff_complete',
  'completed',
  'canceled',
  'failed',
];

function isDispatchable(row: TransportRequest): boolean {
  return !POST_DISPATCH_STATUSES.includes(row.status);
}

export default function WorklistPage({ title, subtitle, current, requestType, mode = 'default', children }: WorklistPageProps) {
  const encounterId = linkedId('encounterId');
  const requestsQuery = useTransportRequests(requestType, mode === 'dispatch' ? 'dispatch' : 'active', encounterId);
  const overviewQuery = useTransportOverview();
  const createRequest = useCreateTransportRequest();
  const assignRequest = useAssignTransportRequest();
  const updateStatus = useUpdateTransportStatus();
  const cancelRequest = useCancelTransportRequest();
  const completeHandoff = useCompleteTransportHandoff();
  const resourcesQuery = useTransportResources();
  const vendorsQuery = useTransportVendors();
  const allRows = requestsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const isDispatch = mode === 'dispatch';
  const rows = isDispatch ? allRows.filter(isDispatchable) : allRows;
  const unassigned = rows.filter((row) => !row.assigned_team && !row.assigned_vendor).length;
  const active = rows.filter((row) => !['completed', 'canceled', 'failed'].includes(row.status));
  const atRisk = rows.filter((row) => row.sla.at_risk).length;

  function handleCreate() {
    createRequest.mutate(sampleRequest(requestType ?? 'inpatient'));
  }

  function handleAssign(request: TransportRequest) {
    const preferVendor = request.request_type === 'discharge' || request.request_type === 'care_transition';
    const preferred = preferVendor ? (vendorsQuery.data ?? []) : (resourcesQuery.data ?? []);
    const fallback = preferVendor ? (resourcesQuery.data ?? []) : (vendorsQuery.data ?? []);
    const options = [...preferred, ...fallback];
    const resource = options.find((option: TransportOption) =>
      (option.available ?? 0) > 0
      && (!option.capabilities?.length || option.capabilities.includes(request.transport_mode)),
    );
    if (!resource) {
      window.alert(`No configured resource has capacity for ${request.transport_mode} transport.`);
      return;
    }
    assignRequest.mutate({ id: request.transport_request_id, resourceKey: resource.key });
  }

  function handleStatus(request: TransportRequest, status: TransportStatus) {
    if (status === 'canceled') {
      const reason = window.prompt('Why is this transport being canceled?')?.trim();
      if (reason) cancelRequest.mutate({ id: request.transport_request_id, reason });
      return;
    }
    const needsReason = ['patient_not_ready', 'escalated', 'failed'].includes(status);
    const reason = needsReason ? window.prompt(`Reason for ${status.replaceAll('_', ' ')}:`)?.trim() : undefined;
    if (needsReason && !reason) return;
    updateStatus.mutate({ id: request.transport_request_id, status, reason });
  }

  function handleHandoff(request: TransportRequest, input: CompleteTransportHandoffInput) {
    completeHandoff.mutate({ id: request.transport_request_id, input });
  }

  return (
    <TransportLayout title={title} subtitle={subtitle} current={current}>
      {requestsQuery.isError ? (
        <OperationalDataError
          title="Transport worklist unavailable"
          error={requestsQuery.error}
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : requestsQuery.isLoading ? (
        <div className="rounded-md border border-healthcare-border p-4 text-sm/[18px] text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
          Loading transport requests...
        </div>
      ) : (
        <>
      {overviewQuery.data ? <SourceFreshnessBanner source={overviewQuery.data.source} onRetry={() => void overviewQuery.refetch()} /> : null}
      <EncounterFilterNotice encounterId={encounterId} found={rows.length > 0} missing="this transport worklist" allHref={current} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile label={isDispatch ? 'In Queue' : 'Visible Requests'} value={rows.length} />
        {isDispatch ? (
          <MetricTile label="Unassigned" value={unassigned} tone={unassigned > 0 ? 'risk' : 'good'} />
        ) : (
          <MetricTile label="Active" value={active.length} />
        )}
        <MetricTile label="At Risk" value={atRisk} tone={atRisk > 0 ? 'risk' : 'neutral'} />
        {isDispatch ? (
          <MetricTile label="Assigned" value={rows.length - unassigned} tone="good" />
        ) : (
          <MetricTile label="Completed" value={rows.filter((row) => row.status === 'completed').length} tone="good" />
        )}
      </div>

      {children}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-healthcare-border bg-healthcare-surface p-4 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
        <div>
          <h2 className="text-lg/[22px] font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            {isDispatch
              ? 'Dispatch queue'
              : requestType
                ? `${typeLabels[requestType]} worklist`
                : 'Enterprise transport worklist'}
          </h2>
          <p className="text-sm/[18px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            {isDispatch
              ? 'Assign a team or vendor, then launch movement. Requests drop off once en route.'
              : 'Operational controls update the canonical transport event stream.'}
          </p>
        </div>
        {overviewQuery.data?.source.synthetic ? (
          <button
            type="button"
            onClick={handleCreate}
            disabled={createRequest.isPending}
            className="rounded-md border border-healthcare-border px-3 py-1.5 text-sm/[18px] font-medium text-healthcare-text-secondary hover:bg-healthcare-hover disabled:opacity-60 dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark dark:hover:bg-healthcare-hover-dark"
          >
            {createRequest.isPending ? 'Creating...' : 'Create sample request (demo)'}
          </button>
        ) : null}
      </div>

      <div className="space-y-3">
        {rows.length === 0 ? (
          encounterId !== null ? null : isDispatch ? (
            <div className="rounded-md border border-healthcare-border bg-healthcare-surface p-6 text-center dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
              <CheckCircle2 className="mx-auto h-8 w-8 text-healthcare-success dark:text-healthcare-success-dark" />
              <h3 className="mt-3 text-lg/[22px] font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Dispatch queue clear
              </h3>
              <p className="mx-auto mt-1 max-w-xl text-sm/[18px] text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                No requests are awaiting assignment or launch. New requests appear here until they go en route.
              </p>
            </div>
          ) : (
            <EmptyTransportState onCreate={overviewQuery.data?.source.synthetic ? handleCreate : undefined} />
          )
        ) : (
          rows.map((request) => (
            <TransportRequestRow
              key={request.transport_request_id}
              request={request}
              onAssign={handleAssign}
              onStatus={handleStatus}
              onHandoff={handleHandoff}
            />
          ))
        )}
      </div>
      {requestsQuery.hasNextPage ? (
        <button
          type="button"
          onClick={() => void requestsQuery.fetchNextPage()}
          disabled={requestsQuery.isFetchingNextPage}
          className="w-full rounded-md border border-healthcare-border px-4 py-2 text-sm font-semibold text-healthcare-text-primary hover:bg-healthcare-hover disabled:opacity-60 dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
        >
          {requestsQuery.isFetchingNextPage ? 'Loading more...' : 'Load more requests'}
        </button>
      ) : null}
        </>
      )}
    </TransportLayout>
  );
}
