import React from 'react';
import { Head } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import CaseTracker from '@/Components/Operations/CaseManagement/CaseTracker';
import { OperationalDataError, SourceFreshnessBanner } from '@/Components/Operations/OperationalDataState';
import { Panel, EmptyState } from '@/Components/system';
import { formatOperatingDay } from '@/features/operations/operatingDay';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';

const PAYLOAD = ['procedures', 'specialties', 'locations', 'stats', 'operatingDay', 'source'];

// No default props: a missing payload is a fault to report, never a cue to
// render sample cases beside real blood-bank and frozen-section gates.
export default function CaseManagement({ procedures, specialties, locations, stats, operatingDay, source }) {
  const { failed, refresh } = useSnapshotRefresh(PAYLOAD);
  const available = Array.isArray(procedures) && Boolean(stats);

  return (
    <DashboardLayout>
      <Head title="Case Management" />
      <PageContentLayout
        title="Case Management"
        subtitle={operatingDay
          ? `Simulation · Seeded operating day ${formatOperatingDay(operatingDay)}. Phases, delays and progress are simulated.`
          : 'Simulation · Surgical cases for the latest seeded operating day'}
      >
        <div className="flex flex-col gap-5">
          {available && source ? <SourceFreshnessBanner source={source} onRetry={refresh} /> : null}
          {available && failed ? <p role="alert">Refresh failed. The previous snapshot may be outdated.</p> : null}

          {!available ? (
            <OperationalDataError title="Case board unavailable" onRetry={refresh} />
          ) : procedures.length === 0 ? (
            <Panel className="p-4">
              <EmptyState message="No surgical cases in this snapshot." icon="heroicons:calendar-days" />
            </Panel>
          ) : (
            <CaseTracker
              procedures={procedures}
              specialties={specialties ?? {}}
              locations={locations ?? {}}
              stats={stats}
            />
          )}
        </div>
      </PageContentLayout>
    </DashboardLayout>
  );
}
