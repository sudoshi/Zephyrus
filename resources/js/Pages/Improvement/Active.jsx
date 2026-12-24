import React from 'react';
import PropTypes from 'prop-types';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';
import { Head, Link } from '@inertiajs/react';
import { Activity, CheckCircle, Target } from 'lucide-react';
import { CycleList } from './PDSA/CycleList';
import { formatMoment, pdsaDraftHref } from './PDSA/cycleRecord';

const muted = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

const barrierDraft = (barrier) => pdsaDraftHref({
  title: barrier.unitLabel ? `${barrier.label}: ${barrier.unitLabel}` : barrier.label,
  rationale: `Reported ${barrier.category} barrier, opened ${formatMoment(barrier.openedAt)}.`,
  source: 'barrier',
});

const Active = ({ cycles, cycleCounts, reportedBarriers }) => {
  const { refresh } = useSnapshotRefresh(['cycles', 'cycleCounts', 'reportedBarriers']);
  const cards = [
    { title: 'Active', value: cycleCounts?.active, icon: Activity },
    { title: 'Planned', value: cycleCounts?.planned, icon: Target },
    { title: 'Completed', value: cycleCounts?.completed, icon: CheckCircle },
  ];

  return (
    <DashboardLayout>
      {/* Title matches the "Active Cycles" navigation label — landing on a page
          whose H1 differs from the link you clicked breaks orientation. */}
      <Head title="Active Cycles - Improvement" />
      <PageContentLayout
        title="Active Cycles"
        subtitle="Active PDSA cycles and open reported barriers"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {cards.map((card) => (
            <div key={card.title} className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-sm p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm ${muted}`}>{card.title}</p>
                  <p className="text-2xl font-semibold mt-1 tabular-nums">{card.value ?? 'Not available'}</p>
                </div>
                <card.icon className="h-8 w-8 text-healthcare-primary dark:text-healthcare-primary-dark" aria-hidden="true" />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-sm p-4 mb-6">
          <h2 className="text-lg font-semibold mb-1">Reported Barriers</h2>
          <p className={`mb-4 text-sm ${muted}`}>Open barriers, newest first, up to 20.</p>
          {!reportedBarriers && <p className={`text-sm ${muted}`}>Open barriers could not be loaded.</p>}
          {reportedBarriers?.length === 0 && <p className={`text-sm ${muted}`}>No open barriers are recorded.</p>}
          <div className="grid grid-cols-1 gap-4">
            {(reportedBarriers ?? []).map((barrier) => (
              <div key={barrier.barrierId} className="border border-healthcare-border dark:border-healthcare-border-dark rounded-lg p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-healthcare-background dark:bg-healthcare-background-dark mb-2 ${muted}`}>
                      {barrier.department === 'rad' ? 'Radiology' : barrier.category}
                    </span>
                    <h3 className="text-base font-medium mb-1">{barrier.label}</h3>
                    <p className={`text-sm mb-2 ${muted}`}>{barrier.description || 'No operational detail documented.'}</p>
                    <div className={`flex flex-wrap items-center gap-4 text-sm tabular-nums ${muted}`}>
                      <span>Unit: {barrier.unitLabel || 'Not recorded'}</span>
                      <span>Owner: {barrier.owner || 'Not recorded'}</span>
                      <span>Opened: {barrier.openedAt ? new Date(barrier.openedAt).toLocaleString() : 'Not recorded'}</span>
                    </div>
                  </div>
                  <Link
                    href={barrierDraft(barrier)}
                    className="whitespace-nowrap text-healthcare-primary dark:text-healthcare-primary-dark hover:underline text-sm"
                  >
                    Start PDSA Cycle
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-sm p-4">
          <h2 className="text-lg font-semibold mb-4">Active PDSA Cycles</h2>
          {!cycles && <OperationalDataError title="Active cycles could not be loaded" onRetry={refresh} />}
          {cycles?.length === 0 && <p className={`text-sm ${muted}`}>No active PDSA cycles are recorded.</p>}
          <CycleList cycles={cycles ?? []} />
        </div>
      </PageContentLayout>
    </DashboardLayout>
  );
};

Active.propTypes = {
  cycles: PropTypes.arrayOf(PropTypes.object),
  cycleCounts: PropTypes.shape({
    total: PropTypes.number, planned: PropTypes.number, active: PropTypes.number, completed: PropTypes.number,
  }),
  reportedBarriers: PropTypes.arrayOf(PropTypes.shape({
    barrierId: PropTypes.number.isRequired,
    category: PropTypes.string,
    label: PropTypes.string.isRequired,
    description: PropTypes.string,
    owner: PropTypes.string,
    unitLabel: PropTypes.string,
    department: PropTypes.string,
    openedAt: PropTypes.string,
  })),
};

export default Active;
