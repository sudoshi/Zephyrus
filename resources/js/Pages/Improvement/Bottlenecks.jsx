import React from 'react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { EmptyState } from '@/Components/system';
import { useSnapshotRefresh } from '@/features/operations/useSnapshotRefresh';
import { Head } from '@inertiajs/react';
import { AlertCircle, Activity, AlertTriangle } from 'lucide-react';
import { formatProcessDuration } from '@/Components/Process/formatDuration';

const HIGHEST_LEVEL = 3;
const PATIENT_CHECKS = ['long_stay', 'ed_stay'];
const muted = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';
const surface = 'bg-healthcare-surface dark:bg-healthcare-surface-dark rounded-lg shadow-sm p-4';
const headerCell = `px-3 py-2 text-left text-xs font-medium uppercase ${muted}`;

const Bottlenecks = ({ bottlenecks = null, sampleResources = [] }) => {
  const { refresh } = useSnapshotRefresh(['bottlenecks']);
  const rows = bottlenecks?.bottleneckData ?? [];
  const checks = bottlenecks?.checks ?? [];
  const evaluated = (keys) => checks.some((check) => check.evaluated > 0 && (!keys || keys.includes(check.key)));

  // A count of zero is only true when the checks behind it had records to read.
  const cards = [
    { title: 'Signals Found', value: evaluated() ? rows.length : null, icon: AlertCircle },
    {
      title: 'Highest Rule Level',
      value: rows.length ? `${Math.max(...rows.map((row) => row.stressScore))} of ${HIGHEST_LEVEL}` : (evaluated() ? 'None' : null),
      icon: AlertTriangle,
    },
    {
      title: 'Patients in These Signals',
      value: evaluated(PATIENT_CHECKS) ? bottlenecks.stats.patientImpact : null,
      icon: Activity,
    },
  ];

  return (
    <DashboardLayout>
      <Head title="Process Bottlenecks - ZephyrusOR" />
      <PageContentLayout
        title="Process Bottlenecks Analysis"
        subtitle="Signals counted from current census, stay, transport and OR schedule records"
      >
        {!bottlenecks && (
          <div className="mb-6">
            <OperationalDataError title="Bottleneck signals could not be loaded" onRetry={refresh} />
          </div>
        )}

        {bottlenecks && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {cards.map((card) => (
              <div key={card.title} className={surface}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm ${muted}`}>{card.title}</p>
                    <p className="text-2xl font-semibold mt-1 tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      {card.value ?? 'Not available'}
                    </p>
                  </div>
                  <card.icon className="h-8 w-8 text-healthcare-primary dark:text-healthcare-primary-dark" aria-hidden="true" />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {bottlenecks && (
            <div className={surface}>
              <h2 className="text-lg font-semibold">Current Bottleneck Signals</h2>
              <p className={`mb-4 mt-1 text-sm ${muted}`}>
                Fixed rules rank the list by count and delay. The rule level and score are not measured outcomes, and no cause is implied.
              </p>
              {rows.length === 0 && (
                <EmptyState message={evaluated()
                  ? 'No bottleneck signal was found in the checks that had records.'
                  : 'Bottlenecks could not be checked: none of the sources below has records.'}
                />
              )}
              {rows.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                    <thead>
                      <tr>
                        <th scope="col" className={headerCell}>Rank</th>
                        <th scope="col" className={headerCell}>Signal</th>
                        <th scope="col" className={headerCell}>Location</th>
                        <th scope="col" className={headerCell}>Rule</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark text-sm tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                      {rows.map((row) => (
                        <tr key={row.type}>
                          <td className="px-3 py-2 align-top font-medium">#{row.rank}</td>
                          <td className="px-3 py-2 align-top">
                            <div className="font-medium">{row.type}</div>
                            <div className={`mt-1 text-xs ${muted}`}>{row.basis}</div>
                          </td>
                          <td className="px-3 py-2 align-top">
                            <div>{row.location}</div>
                            <div className="mt-1 font-medium">{`${row.count} ${row.countUnit}`}</div>
                            {row.measure && <div className={`mt-1 text-xs ${muted}`}>{row.measure}</div>}
                            {row.observedAt && (
                              <div className={`mt-1 text-xs ${muted}`}>Oldest census used: {new Date(row.observedAt).toLocaleString()}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 align-top whitespace-nowrap">
                            <div>Level {row.stressScore} of {HIGHEST_LEVEL}</div>
                            <div className={`mt-1 text-xs ${muted}`}>Score {row.impactScore.toFixed(1)}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <h3 className="mt-4 text-sm font-semibold">What was checked</h3>
              <ul className={`mt-1 space-y-1 text-xs tabular-nums ${muted}`}>
                {checks.map((check) => (
                  <li key={check.key} className="flex justify-between gap-4">
                    <span>{check.label}</span>
                    <span>{check.evaluated > 0 ? `${check.evaluated} checked` : 'No records to check'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={surface}>
            <h2 className="text-lg font-semibold mb-4">Resource Utilization & Stress</h2>
            {sampleResources.length === 0 ? (
              <EmptyState message="No resource utilization evidence is connected for this facility." />
            ) : (
              <>
              <p className={`mb-4 text-sm ${muted}`}>Sample data · Illustrative figures, not measurements from this facility</p>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase">Resource</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase">Peak Time</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase">Utilization</th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark uppercase">Insights</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                    {sampleResources.map((item, index) => (
                      <tr key={index} className="hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark">
                        <td className="px-3 py-2">
                          <div className="font-medium text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{item.resource}</div>
                          <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-healthcare-background dark:bg-healthcare-background-dark">
                              {formatProcessDuration(item.responseTime)}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-healthcare-background dark:bg-healthcare-background-dark">
                              {item.completionRate}
                            </span>
                          </div>
                          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark mt-1 font-medium">
                            {item.staffingGap}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{item.peakTime}</div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {item.criticalAreas.map((area, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-healthcare-background dark:bg-healthcare-background-dark text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
                              >
                                {area}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center mb-2">
                            <div className="w-24 bg-healthcare-border dark:bg-healthcare-border-dark rounded-full h-2.5 mr-2 overflow-hidden">
                              <div
                                className="h-2.5 rounded-full bg-healthcare-primary dark:bg-healthcare-primary-dark"
                                style={{ width: `${item.utilization}%` }}
                              />
                            </div>
                            <span className="text-sm font-medium">{item.utilization}%</span>
                          </div>
                          <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark flex items-center gap-1">
                            <span>Target:</span>
                            <span className="font-medium">{item.target}%</span>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{item.insight}</div>
                          <ul className="mt-2 space-y-1.5">
                            {item.recommendations.map((rec, idx) => (
                              <li key={idx} className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark flex items-start">
                                <span className="w-1 h-1 bg-healthcare-primary dark:bg-healthcare-primary-dark rounded-full mr-2 mt-1.5"></span>
                                <span className="flex-1">{rec}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      </PageContentLayout>
    </DashboardLayout>
  );
};

export default Bottlenecks;
