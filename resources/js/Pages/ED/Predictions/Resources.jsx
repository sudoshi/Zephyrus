import React, { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import DashboardLayout from '@/Components/Dashboard/DashboardLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';
import BarChart from '@/Components/Dashboard/Charts/BarChart';
import { OperationalDataError } from '@/Components/Operations/OperationalDataState';
import { Icon } from '@iconify/react';
import { formatDurationHours } from '@/lib/duration';

// ED Resource Optimization (Predictions). Answers one operational question for
// the next 8h horizon: does the on-shift roster cover the staffing/bed load
// implied by PREDICTED arrivals and their acuity, and where should the next
// resource go? Rebuilt on the gold-standard design system: KPI wall is one
// MetricGrid, the required-vs-available chart + allocation table + recommendation
// /acuity lists live in Panels under Section headers (the resource-type toggle
// lives in the Section `actions` slot). Values come from
// ResourceOptimizationService; hours without a recorded roster are not compared.

const formatRecommendationTime = (value) => {
  const match = String(value).match(/^Next\s+(\d+(?:\.\d+)?)h$/i);

  return match ? `Next ${formatDurationHours(Number(match[1]))}` : value;
};

// --- status / priority → token helpers (healthcare-* only) ------------------
const STATUS_TEXT = {
  critical: 'text-healthcare-critical dark:text-healthcare-critical-dark',
  warning: 'text-healthcare-warning dark:text-healthcare-warning-dark',
  optimal: 'text-healthcare-success dark:text-healthcare-success-dark',
  success: 'text-healthcare-success dark:text-healthcare-success-dark',
  info: 'text-healthcare-info dark:text-healthcare-info-dark',
  unknown: 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark',
};

const STATUS_DOT = {
  critical: 'bg-healthcare-critical dark:bg-healthcare-critical-dark',
  warning: 'bg-healthcare-warning dark:bg-healthcare-warning-dark',
  optimal: 'bg-healthcare-success dark:bg-healthcare-success-dark',
  info: 'bg-healthcare-info dark:bg-healthcare-info-dark',
  unknown: 'border border-healthcare-border dark:border-healthcare-border-dark',
};

const NEUTRAL_TEXT = 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark';

const STATUS_ICON = {
  critical: 'heroicons:exclamation-triangle',
  warning: 'heroicons:exclamation-circle',
  optimal: 'heroicons:check-circle',
  info: 'heroicons:information-circle',
  unknown: 'heroicons:question-mark-circle',
};

const STATUS_LABEL = {
  critical: 'Understaffed',
  warning: 'Tight',
  optimal: 'Covered',
  unknown: 'Not compared',
};

const PRIORITY_BADGE = {
  critical: 'bg-healthcare-critical/10 text-healthcare-critical dark:bg-healthcare-critical-dark/15 dark:text-healthcare-critical-dark',
  warning: 'bg-healthcare-warning/10 text-healthcare-warning dark:bg-healthcare-warning-dark/15 dark:text-healthcare-warning-dark',
  info: 'bg-healthcare-info/10 text-healthcare-info dark:bg-healthcare-info-dark/15 dark:text-healthcare-info-dark',
};

const PRIORITY_LABEL = { critical: 'Critical', warning: 'Watch', info: 'Steady' };

// ESI badge palette — data-driven (clinical triage scale), not status color.
const ESI_BADGE = {
  1: 'bg-healthcare-critical/10 text-healthcare-critical dark:bg-healthcare-critical-dark/15 dark:text-healthcare-critical-dark',
  2: 'bg-healthcare-warning/10 text-healthcare-warning dark:bg-healthcare-warning-dark/15 dark:text-healthcare-warning-dark',
  3: 'bg-healthcare-info/10 text-healthcare-info dark:bg-healthcare-info-dark/15 dark:text-healthcare-info-dark',
  4: 'bg-healthcare-success/10 text-healthcare-success dark:bg-healthcare-success-dark/15 dark:text-healthcare-success-dark',
  5: 'bg-healthcare-success/10 text-healthcare-success dark:bg-healthcare-success-dark/15 dark:text-healthcare-success-dark',
};

const cssVar = (name, fallback) => {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v})` : fallback;
};

// Per-resource view config for the required-vs-available chart toggle.
const RESOURCE_VIEWS = {
  nurses: {
    label: 'Nurses',
    icon: 'heroicons:user-group',
    requiredKey: 'requiredNurses',
    availableKey: 'availableNurses',
  },
  providers: {
    label: 'Providers',
    icon: 'heroicons:identification',
    requiredKey: 'requiredProviders',
    availableKey: 'availableProviders',
  },
  beds: {
    label: 'Beds',
    icon: 'heroicons:rectangle-stack',
    requiredKey: 'requiredBeds',
    availableKey: 'availableBeds',
  },
};

const AllocationCell = ({ required, available }) => (
  <td className="px-4 py-3 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
    <span className={available !== null && required > available ? STATUS_TEXT.critical : ''}>{required}</span>
    <span className={NEUTRAL_TEXT}> / {available ?? 'unknown'}</span>
  </td>
);

export default function Resources({
  kpis,
  forecast,
  staffingRecorded = false,
  arrivalsRecorded = false,
  recommendations = [],
  acuityMix = [],
  generatedAt = null,
}) {
  const rows = useMemo(() => forecast ?? [], [forecast]);

  const [resourceView, setResourceView] = useState('nurses');
  const view = RESOURCE_VIEWS[resourceView];

  // Required-vs-available grouped bars for the selected resource.
  const chartData = useMemo(
    () => ({
      labels: rows.map((r) => r.hour),
      datasets: [
        {
          label: `Required ${view.label.toLowerCase()}`,
          data: rows.map((r) => r[view.requiredKey]),
          backgroundColor: cssVar('--color-healthcare-warning', '#F59E0B'),
          borderRadius: 4,
          maxBarThickness: 22,
        },
        {
          label: `Available ${view.label.toLowerCase()}`,
          data: rows.map((r) => r[view.availableKey]),
          backgroundColor: cssVar('--color-healthcare-info', '#0EA5E9'),
          borderRadius: 4,
          maxBarThickness: 22,
        },
      ],
    }),
    [rows, view],
  );

  const chartOptions = {
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true },
      },
    },
  };

  const hasData = rows.length > 0;
  const hoursAtRisk = rows.filter((r) => r.status === 'critical' || r.status === 'warning').length;
  const hoursNotCompared = rows.filter((r) => r.status === 'unknown').length;
  const totalPredicted = rows.reduce((acc, r) => acc + (r.predictedArrivals || 0), 0);

  if (!kpis || !forecast) {
    return (
      <DashboardLayout>
        <Head title="Resource Optimization - Emergency" />
        <PageContentLayout title="Resource Optimization" subtitle="Staffing and bed allocation from predicted arrivals">
          <OperationalDataError title="Resource forecast unavailable" onRetry={() => router.reload()} />
        </PageContentLayout>
      </DashboardLayout>
    );
  }

  const { peakArrivals, nurseGap, bedPressure, highAcuityShare } = kpis;
  // An unknown value shows a dash and no status; it is never scored as zero.
  const known = (value, input) => (value === null
    ? { value: 0, display: '—', status: 'neutral' }
    : { value: Number(value), ...input });
  const kpiMetrics = [
    metric({
      key: 'peak-arrivals', label: 'Peak predicted arrivals',
      ...known(peakArrivals.value, { status: 'info' }),
      caption: peakArrivals.value === null ? 'No arrival history' : `Busiest hour at ${peakArrivals.hour}`,
      definition: 'Highest predicted arrivals in any single hour of the horizon.',
    }),
    metric({
      key: 'nurse-gap', label: 'Max nurse gap', goodWhenDown: true,
      ...known(nurseGap.value, { status: nurseGap.value > 0 ? 'critical' : hoursNotCompared > 0 ? 'neutral' : 'success' }),
      caption: nurseGap.value === null
        ? 'No roster to compare'
        : nurseGap.value > 0
          ? `Shortfall at ${nurseGap.hour}`
          : hoursNotCompared > 0 ? 'No gap in the hours compared' : 'Scheduled nurses cover demand',
      definition: 'Largest shortfall of scheduled nurses against predicted need, over hours with a recorded roster.',
    }),
    metric({
      key: 'bed-pressure', label: 'Peak bed pressure', target: 100, goodWhenDown: true,
      ...known(bedPressure.value, {
        unit: '%', status: bedPressure.value >= 100 ? 'critical' : bedPressure.value >= 80 ? 'warning' : 'success',
      }),
      caption: bedPressure.value === null ? 'Beds or arrivals not recorded' : 'Required vs staffed beds',
      definition: 'Peak required beds as a share of staffed beds (100% = at capacity).',
    }),
    metric({
      key: 'high-acuity-share', label: 'High-acuity share',
      ...known(highAcuityShare.value, { unit: '%', status: highAcuityShare.value >= 25 ? 'warning' : 'success' }),
      caption: highAcuityShare.value === null ? 'No ESI recorded' : 'ESI 1-2 of recent arrivals',
      definition: 'Share of recent arrivals triaged ESI 1-2, applied to the forecast.',
    }),
  ];

  const headline = !arrivalsRecorded
    ? 'No forecast'
    : hoursAtRisk > 0
      ? `${formatDurationHours(hoursAtRisk)} of ${formatDurationHours(rows.length)} under pressure`
      : hoursNotCompared > 0
        ? `${formatDurationHours(hoursNotCompared)} of ${formatDurationHours(rows.length)} not compared`
        : 'Schedule covers all forecast hours';
  const gaps = [
    !arrivalsRecorded && 'No ED arrivals are recorded for the past 14 days, so there is no forecast.',
    arrivalsRecorded && !staffingRecorded && 'No ED staffing plan is recorded for these hours, so staffing cannot be compared.',
    arrivalsRecorded && acuityMix.length === 0 && 'No ESI is recorded for recent arrivals, so a typical acuity mix is assumed.',
  ].filter(Boolean);

  return (
    <DashboardLayout>
      <Head title="Resource Optimization - Emergency" />
      <PageContentLayout
        title="Resource Optimization"
        subtitle="Staffing and bed need for the next 8 hours, from recent arrivals and acuity"
        headerContent={
          <div className="flex items-center gap-2 rounded-md bg-healthcare-surface dark:bg-healthcare-surface-dark px-3 py-1.5 shadow-sm">
            <Icon
              icon="heroicons:cpu-chip"
              className="h-4 w-4 text-healthcare-info dark:text-healthcare-info-dark"
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              {headline}
            </span>
          </div>
        }
      >
        <div className="flex flex-col gap-5">
          {gaps.length > 0 && (
            <div role="note" className="space-y-1 rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-sm text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-secondary-dark">
              {gaps.map((gap) => <p key={gap}>{gap}</p>)}
            </div>
          )}
          {/* KPI wall */}
          <Section
            title="Resource pressure"
            icon="heroicons:cpu-chip"
            summary={`${totalPredicted} predicted arrivals across the next ${formatDurationHours(rows.length)}`}
          >
            <MetricGrid metrics={kpiMetrics} />
          </Section>

          {/* Required vs available chart — resource toggle lives in actions */}
          <Section
            title={`Required vs available — ${view.label}`}
            icon="heroicons:chart-bar"
            summary={`${totalPredicted} predicted arrivals across the next ${formatDurationHours(rows.length)}`}
            actions={
              <div
                className="inline-flex rounded-md bg-healthcare-background dark:bg-healthcare-background-dark p-0.5"
                role="tablist"
                aria-label="Resource type"
              >
                {Object.entries(RESOURCE_VIEWS).map(([key, cfg]) => {
                  const activeTab = key === resourceView;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab}
                      onClick={() => setResourceView(key)}
                      className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-healthcare-warning ${
                        activeTab
                          ? 'bg-healthcare-surface dark:bg-healthcare-surface-dark text-healthcare-text-primary dark:text-healthcare-text-primary-dark shadow-sm'
                          : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark hover:text-healthcare-text-primary dark:hover:text-healthcare-text-primary-dark'
                      }`}
                    >
                      <Icon icon={cfg.icon} className="h-4 w-4" aria-hidden="true" />
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            }
          >
            <Panel className="p-4">
              {hasData ? (
                <div className="h-80">
                  <BarChart data={chartData} options={chartOptions} />
                </div>
              ) : (
                <EmptyState
                  icon="heroicons:chart-bar"
                  message="No arrival forecast available for this horizon"
                />
              )}
            </Panel>
          </Section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Hourly allocation board */}
            <Section
              className="lg:col-span-2"
              title="Hourly allocation plan"
              icon="heroicons:table-cells"
              summary="Predicted demand and the roster needed to cover it, hour by hour"
            >
              <Panel className="p-0">
                {hasData ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-healthcare-border dark:border-healthcare-border-dark text-left">
                        <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Hour
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Arrivals
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Nurses
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Providers
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Beds
                        </th>
                        <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr
                          key={r.hour}
                          className="border-b border-healthcare-border dark:border-healthcare-border-dark last:border-0 hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark transition-colors duration-200"
                        >
                          <td className="px-4 py-3 font-medium tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            {r.hour}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            {r.predictedArrivals}
                          </td>
                          <AllocationCell required={r.requiredNurses} available={r.availableNurses} />
                          <AllocationCell required={r.requiredProviders} available={r.availableProviders} />
                          <AllocationCell required={r.requiredBeds} available={r.availableBeds} />
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`h-2 w-2 rounded-full ${STATUS_DOT[r.status] ?? STATUS_DOT.unknown}`}
                                aria-hidden="true"
                              />
                              <Icon
                                icon={STATUS_ICON[r.status] ?? STATUS_ICON.unknown}
                                className={`h-4 w-4 ${STATUS_TEXT[r.status] ?? STATUS_TEXT.unknown}`}
                                aria-hidden="true"
                              />
                              <span className={`text-xs font-medium ${STATUS_TEXT[r.status] ?? STATUS_TEXT.unknown}`}>
                                {STATUS_LABEL[r.status] ?? STATUS_LABEL.unknown}
                              </span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4">
                    <EmptyState
                      icon="heroicons:table-cells"
                      message="No hourly allocation plan available"
                    />
                  </div>
                )}
              </Panel>
            </Section>

            {/* Right rail: recommendations + acuity mix */}
            <div className="flex flex-col gap-5">
              <Section
                title="Recommendations"
                icon="heroicons:clipboard-document-list"
                summary="Prioritized by severity"
              >
                <Panel className="space-y-3 p-4">
                  {recommendations.length === 0 && (
                    <EmptyState icon="heroicons:clipboard-document-list" message="No forecast to base a recommendation on" />
                  )}
                  {recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-start gap-3 rounded-md border border-healthcare-border dark:border-healthcare-border-dark p-3"
                    >
                      <Icon
                        icon={STATUS_ICON[rec.priority] ?? STATUS_ICON.info}
                        className={`mt-0.5 h-5 w-5 flex-shrink-0 ${STATUS_TEXT[rec.priority] ?? STATUS_TEXT.info}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            {rec.resource}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_BADGE[rec.priority] ?? PRIORITY_BADGE.info}`}
                          >
                            {PRIORITY_LABEL[rec.priority] ?? 'Steady'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {rec.detail}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {formatRecommendationTime(rec.hour)}
                        </p>
                      </div>
                    </div>
                  ))}
                </Panel>
              </Section>

              <Section
                title="Recent acuity mix"
                icon="heroicons:chart-pie"
                summary="Drives the staffing weight per arrival"
              >
                <Panel className="space-y-3 p-4">
                  {acuityMix.length === 0 && (
                    <EmptyState icon="heroicons:chart-pie" message="No ESI recorded for recent arrivals" />
                  )}
                  {acuityMix.map((a) => (
                    <div key={a.esi} className="flex items-center gap-3">
                      <span
                        className={`inline-flex h-6 w-8 items-center justify-center rounded text-xs font-semibold tabular-nums ${ESI_BADGE[a.esi] ?? ESI_BADGE[3]}`}
                      >
                        {a.esi}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            {a.label}
                          </span>
                          <span className="text-sm font-medium tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            {a.pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-healthcare-background dark:bg-healthcare-background-dark">
                          <div
                            className={`h-full rounded-full ${STATUS_DOT[a.esi <= 2 ? (a.esi === 1 ? 'critical' : 'warning') : 'info']}`}
                            style={{ width: `${Math.min(100, a.pct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </Panel>
              </Section>
            </div>
          </div>

          {generatedAt && (
            <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Forecast generated {new Date(generatedAt).toLocaleString()}
            </p>
          )}
        </div>
      </PageContentLayout>
    </DashboardLayout>
  );
}
