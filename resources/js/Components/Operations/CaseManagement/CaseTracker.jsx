import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import { ProgressBar, CaseStatusBadge } from './StatusIndicator';
import CareJourneyModal from './CareJourneyModal';
import CareJourneyCard from './CareJourneyCard';
import { Section, MetricGrid, Panel, metric, STATUS_VAR } from '@/Components/system';
import { formatDurationMinutes } from '@/lib/duration';
import BloodBankGate from '@/Components/Lab/BloodBankGate';
import FrozenSectionTimer from '@/Components/Lab/FrozenSectionTimer';

// Every number here is counted from the payload. A measure the payload does not
// carry (turnover, on-time history, vitals) is left out, not filled in.

// Map the operational status used across the case-tracker into the four-color
// command-center vocabulary so STATUS_VAR drives every status surface here.
const onTimeStatus = (rate) =>
  rate >= 95 ? 'success' : rate >= 80 ? 'info' : rate >= 60 ? 'warning' : 'critical';

const utilizationStatus = (rate) =>
  rate >= 90 ? 'critical' : rate >= 75 ? 'warning' : 'success';

// What the recorded room times support saying about a case. "Recovery" only
// means the patient has left the room; where they went is not recorded.
const PHASE_LABEL = { 'Pre-Op': 'Not yet in room', Procedure: 'In room', Recovery: 'Out of room' };

const CaseTracker = ({ procedures, specialties, locations, stats }) => {
  // Open on the cases in a room now; the whole day is one click away.
  const [selectedPhase, setSelectedPhase] = useState(() => (procedures.some((proc) => proc.phase === 'Procedure') ? 'Procedure' : 'all'));
  const [selectedCase, setSelectedCase] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleCaseClick = (caseData) => {
    setSelectedCase(caseData);
    setIsModalOpen(true);
  };

  const handleCloseDetail = () => {
    setSelectedCase(null);
    setIsModalOpen(false);
  };

  const delayedCount = procedures.filter((proc) => proc.resourceStatus === 'Delayed').length;

  const total = Number(stats.totalPatients ?? procedures.length);
  const withoutDelay = procedures.length - delayedCount;
  const rooms = Object.values(locations).reduce(
    (sum, location) => ({ total: sum.total + location.total, inUse: sum.inUse + location.inUse }),
    { total: 0, inUse: 0 },
  );
  const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  const visibleProcedures = procedures.filter((proc) => selectedPhase === 'all' || proc.phase === selectedPhase);

  const kpiMetrics = [
    metric({
      key: 'procedures',
      label: 'Cases',
      value: total,
      status: delayedCount > 0 ? 'warning' : 'success',
      caption: `${stats.inProgress} in progress · ${stats.preOp} pre-op · ${stats.completed} done · ${stats.delayed} delayed`,
      definition: 'Surgical cases on the simulated operating day.',
    }),
    metric({
      key: 'without-delay',
      label: 'No delay flag',
      value: share(withoutDelay, procedures.length),
      unit: '%',
      status: onTimeStatus(share(withoutDelay, procedures.length)),
      caption: `${withoutDelay} of ${procedures.length} cases without a delay flag`,
      definition: 'Cases without a simulated delay flag, divided by all cases on the operating day.',
    }),
    ...(rooms.total > 0 ? [metric({
      key: 'rooms-in-use',
      label: 'Rooms in use',
      value: share(rooms.inUse, rooms.total),
      unit: '%',
      status: utilizationStatus(share(rooms.inUse, rooms.total)),
      caption: `${rooms.inUse} of ${rooms.total} rooms`,
      definition: 'Rooms hosting a case in the Procedure phase, divided by all rooms.',
    })] : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* KPI wall */}
      <Section
        title="Case Throughput"
        icon="heroicons:clipboard-document-check"
        summary={`${stats.totalPatients} cases · ${stats.inProgress} in progress`}
      >
        <MetricGrid metrics={kpiMetrics} />
      </Section>

      {/* Service Line & Resource Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Section title="Service Line Status" icon="heroicons:rectangle-stack">
          <Panel className="p-4">
            <div className="space-y-4">
              {Object.entries(specialties).map(([name, data]) => {
                const onTimeRate = data.count > 0 ? (data.onTime / data.count) * 100 : 0;
                const status = onTimeStatus(onTimeRate);
                return (
                  <div key={name} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`h-8 w-8 rounded-full bg-healthcare-${data.color}-light dark:bg-healthcare-${data.color}-dark/20 flex items-center justify-center`}>
                        <span className={`text-healthcare-${data.color} dark:text-healthcare-${data.color}-dark font-medium tabular-nums`}>
                          {data.count}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{name}</div>
                        <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {data.onTime} on time • {data.delayed} delayed
                        </div>
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 text-sm font-medium tabular-nums"
                      style={{ color: STATUS_VAR[status] }}
                    >
                      <Icon
                        icon={status === 'success' ? 'heroicons:check-circle' : status === 'info' ? 'heroicons:arrow-trending-up' : 'heroicons:exclamation-triangle'}
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      {onTimeRate.toFixed(0)}% On-Time
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </Section>

        <Section title="Resource Status" icon="heroicons:building-office-2">
          <Panel className="p-4">
            <div className="space-y-4">
              {Object.entries(locations).map(([name, data]) => {
                const utilization = data.total > 0 ? (data.inUse / data.total) * 100 : 0;
                const status = utilizationStatus(utilization);
                return (
                  <div key={name} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{name}</div>
                      <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        {data.inUse} in use • {data.total - data.inUse} available
                      </div>
                    </div>
                    <div className="w-36">
                      <div className="h-1.5 bg-healthcare-border dark:bg-healthcare-border-dark rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${utilization}%`, backgroundColor: STATUS_VAR[status] }}
                        ></div>
                      </div>
                      <div className="text-xs tabular-nums text-right mt-1" style={{ color: STATUS_VAR[status] }}>
                        {data.inUse}/{data.total}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>
        </Section>
      </div>

      {/* Active Procedures */}
      <Section
        title="Cases today"
        icon="heroicons:queue-list"
        summary={`${visibleProcedures.length} of ${procedures.length} cases`}
        actions={
          <div className="flex space-x-2">
            {['Pre-Op', 'Procedure', 'Recovery'].map((phase) => (
              <button
                key={phase}
                type="button"
                aria-pressed={selectedPhase === phase}
                onClick={() => setSelectedPhase(phase)}
                className={`px-3 py-1 rounded-full text-sm ${
                  selectedPhase === phase
                    ? 'bg-healthcare-info/10 dark:bg-healthcare-info-dark/20 text-healthcare-info dark:text-healthcare-info-dark'
                    : 'bg-healthcare-background dark:bg-healthcare-background-dark text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                }`}
              >
                {PHASE_LABEL[phase]} ({procedures.filter((proc) => proc.phase === phase).length})
              </button>
            ))}
            <button
              type="button"
              aria-pressed={selectedPhase === 'all'}
              onClick={() => setSelectedPhase('all')}
              className={`px-3 py-1 rounded-full text-sm ${
                selectedPhase === 'all'
                  ? 'bg-healthcare-well dark:bg-healthcare-well-dark text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                  : 'bg-healthcare-background dark:bg-healthcare-background-dark text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
              }`}
            >
              All ({procedures.length})
            </button>
          </div>
        }
      >
        <Panel className="p-4 overflow-hidden">
          {delayedCount > 0 && (
            <div className="mb-4 rounded-lg p-3 flex items-center space-x-2 border border-healthcare-warning dark:border-healthcare-warning-dark bg-healthcare-warning/10 dark:bg-healthcare-warning-dark/20">
              <Icon icon="heroicons:exclamation-circle" className="h-5 w-5 text-healthcare-warning dark:text-healthcare-warning-dark" />
              <span className="text-sm text-healthcare-warning dark:text-healthcare-warning-dark">
                {delayedCount} {delayedCount === 1 ? 'case has' : 'cases have'} run more than 15% past the scheduled duration.
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  <th className="pb-3 font-medium">Case & Procedure</th>
                  <th className="pb-3 font-medium">Location & Staff</th>
                  <th className="pb-3 font-medium">Timing</th>
                  <th className="pb-3 font-medium w-1/3">Status & Progress</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {visibleProcedures.map((proc) => {
                    const startTime = new Date(`2025-01-16T${proc.startTime}`);
                    const estimatedEnd = new Date(startTime.getTime() + proc.expectedDuration * 60000);
                    const estimatedCompletion = estimatedEnd.toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    });

                    let progressStatus = proc.resourceStatus === 'Delayed' ? 'delayed' : 'onTime';
                    if (proc.phase === 'Recovery') progressStatus = 'completed';

                    return (
                      <tr
                        key={proc.id}
                        onClick={() => handleCaseClick(proc)}
                        className={`cursor-pointer border-t border-healthcare-border dark:border-healthcare-border-dark hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark transition-colors duration-150 ${
                          progressStatus === 'delayed' ? 'bg-healthcare-critical/10 dark:bg-healthcare-critical-dark/10' : ''
                        }`}
                      >
                        <td className="py-3 px-2">
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCaseClick(proc);
                            }}
                            className="rounded font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                          >
                            {proc.patient}
                          </button>
                          <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{proc.type}</div>
                          <div className="flex items-center space-x-2 mt-1">
                            <CaseStatusBadge status={proc.status} />
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs ${
                              proc.specialty === 'General Surgery'
                                ? 'bg-healthcare-blue-light dark:bg-healthcare-blue-dark/20 text-healthcare-blue dark:text-healthcare-blue-dark'
                                : proc.specialty === 'Orthopedics'
                                ? 'bg-healthcare-green-light dark:bg-healthcare-green-dark/20 text-healthcare-green dark:text-healthcare-green-dark'
                                : proc.specialty === 'OBGYN'
                                ? 'bg-healthcare-pink-light dark:bg-healthcare-pink-dark/20 text-healthcare-pink dark:text-healthcare-pink-dark'
                                : proc.specialty === 'Cardiac'
                                ? 'bg-healthcare-red-light dark:bg-healthcare-red-dark/20 text-healthcare-red dark:text-healthcare-red-dark'
                                : 'bg-healthcare-yellow-light dark:bg-healthcare-yellow-dark/20 text-healthcare-yellow dark:text-healthcare-yellow-dark'
                            }`}>
                              {proc.specialty}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{proc.location}</div>
                          <div className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{proc.provider}</div>
                          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
                            {PHASE_LABEL[proc.phase]}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="space-y-1">
                            <div className="flex items-center space-x-1">
                              <Icon icon="heroicons:clock" className="h-4 w-4 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark" />
                              <span className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark tabular-nums">{proc.startTime}</span>
                            </div>
                            <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              Duration: {formatDurationMinutes(proc.expectedDuration)}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <ProgressBar
                            value={proc.journey}
                            max={100}
                            status={progressStatus}
                            estimatedCompletion={estimatedCompletion}
                          />
                          <div className="mt-2"><BloodBankGate gate={proc.bloodBankGate} /></div>
                          {proc.frozenSectionTimer ? <div className="mt-2"><FrozenSectionTimer timer={proc.frozenSectionTimer} /></div> : null}
                        </td>
                      </tr>
                    );
                  })}
                {visibleProcedures.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      No cases in this phase.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      </Section>

      {selectedCase && (
        <CareJourneyModal
          open={isModalOpen}
          onClose={handleCloseDetail}
          title={`Simulation · ${selectedCase.patient}`}
        >
          <CareJourneyCard procedure={selectedCase} />
        </CareJourneyModal>
      )}
    </div>
  );
};

export default CaseTracker;
