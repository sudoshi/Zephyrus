import React from 'react';
import RTDCPageLayout from '@/Components/RTDC/RTDCPageLayout';
import BarChart from '@/Components/Dashboard/Charts/BarChart';
import { Icon } from '@iconify/react';
import { Section, MetricGrid, Panel, EmptyState, metric } from '@/Components/system';

// Resource Planning on the shared gold-standard design system. It answers one
// operational question for the next planning horizon: does each unit's STAFFED
// capacity cover its PREDICTED demand, and where should the next nursing
// resource go? KPI wall (Section + MetricGrid) → per-unit demand-vs-capacity
// chart → recommended-staffing table. Values come from prod.* through
// ResourcePlanningAnalyticsService; null means nothing recorded supports them.

// --- status → token helpers (healthcare-* only) -----------------------------
const STATUS_TEXT = {
  critical: 'text-healthcare-critical dark:text-healthcare-critical-dark',
  warning: 'text-healthcare-warning dark:text-healthcare-warning-dark',
  success: 'text-healthcare-success dark:text-healthcare-success-dark',
  info: 'text-healthcare-info dark:text-healthcare-info-dark',
  neutral: 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark',
};

const PRIORITY_BADGE = {
  High: 'bg-healthcare-critical/10 text-healthcare-critical dark:bg-healthcare-critical-dark/15 dark:text-healthcare-critical-dark',
  Medium: 'bg-healthcare-warning/10 text-healthcare-warning dark:bg-healthcare-warning-dark/15 dark:text-healthcare-warning-dark',
  Low: 'bg-healthcare-info/10 text-healthcare-info dark:bg-healthcare-info-dark/15 dark:text-healthcare-info-dark',
};

const cssVar = (name, fallback) => {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v})` : fallback;
};

export default function ResourcePlanning({
  kpis,
  demandVsCapacity,
  recommendations,
  horizon = 'By midnight',
  serviceDate = null,
}) {
  const k = kpis ?? {};
  const rows = demandVsCapacity ?? [];
  const recs = recommendations ?? [];
  const planned = k.unitsPlanned ?? rows.length;
  const unstaffed = k.unitsWithoutStaffing ?? 0;
  const hasPredictions = rows.length > 0;

  const noCapacity = hasPredictions ? 'No staffing plan recorded' : 'No predictions recorded';
  const partial = unstaffed > 0 ? `${unstaffed} of ${planned} units not included: no staffed capacity recorded` : undefined;

  // An unknown value shows a dash in neutral, with no gauge or target.
  const tile = (value, status, input) => (value == null
    ? metric({ ...input, unit: undefined, target: null, value: 0, display: '—', status: 'neutral', caption: input.missing ?? noCapacity })
    : metric({ ...input, value, status: status(value) }));

  const kpiMetrics = [
    tile(k.predictedDemand, () => 'info', {
      key: 'predicted-demand',
      label: 'Predicted demand',
      missing: 'No predictions recorded',
      definition: `Expected incoming bed demand house-wide at the ${horizon.toLowerCase()} horizon.`,
      drillHref: '/rtdc/predictions/demand',
    }),
    tile(k.staffedCapacity, () => 'neutral', {
      key: 'staffed-capacity',
      label: 'Staffed capacity',
      caption: partial,
      definition: 'Estimated beds the present nursing line can cover at each unit’s planned patients per nurse, plus expected discharges.',
    }),
    tile(k.coverage, (v) => (v < 85 ? 'critical' : v < 95 ? 'warning' : unstaffed > 0 ? 'neutral' : 'success'), {
      key: 'coverage',
      label: 'Coverage',
      unit: '%',
      target: 100,
      goodWhenDown: false,
      missing: k.staffedCapacity == null ? noCapacity : 'No demand predicted',
      caption: partial,
      definition: 'Staffed capacity ÷ predicted demand, over units with a staffing plan. Below 85% signals a resourcing gap.',
    }),
    tile(k.netGap, (v) => (v > 5 ? 'critical' : v > 0 ? 'warning' : unstaffed > 0 ? 'neutral' : 'success'), {
      key: 'net-gap',
      label: 'Net bed gap',
      display: k.netGap == null ? undefined : `${k.netGap > 0 ? '+' : ''}${k.netGap.toLocaleString('en-US')}`,
      goodWhenDown: true,
      caption: partial,
      definition: 'Predicted demand minus staffed capacity, over units with a staffing plan.',
    }),
    tile(k.unitsAtRisk, (v) => (v > 3 ? 'critical' : v > 0 ? 'warning' : unstaffed > 0 ? 'neutral' : 'success'), {
      key: 'units-at-risk',
      label: 'Units at risk',
      display: `${k.unitsAtRisk} / ${planned}`,
      goodWhenDown: true,
      missing: 'No predictions recorded',
      caption: unstaffed > 0 ? `${unstaffed} more cannot be judged without a staffing plan` : undefined,
      definition: 'Units with a bed gap, a bed need, or a staffing plan marked short.',
    }),
    tile(k.recommendedRn, (v) => (v > 0 ? 'warning' : unstaffed > 0 ? 'neutral' : 'success'), {
      key: 'recommended-rn',
      label: 'Recommended RNs',
      goodWhenDown: true,
      caption: partial,
      definition: 'Additional registered nurses that would close every known gap at each unit’s planned patients per nurse.',
      drillHref: '/rtdc/huddle/service',
    }),
  ];

  const headline = !hasPredictions
    ? 'No predictions recorded for this horizon'
    : k.coverage == null
      ? 'Coverage unknown'
      : `${k.coverage}% of predicted demand covered${unstaffed > 0 ? ` in ${planned - unstaffed} of ${planned} units` : ' house-wide'}`;

  const allClear = !hasPredictions
    ? 'No predictions recorded for this horizon'
    : unstaffed === planned
      ? 'No staffing plans recorded, so no staffing gap can be worked out'
      : unstaffed > 0
        ? `No gap where staffed capacity is known. ${unstaffed} of ${planned} units ${unstaffed === 1 ? 'has' : 'have'} none recorded.`
        : 'All units staffed to predicted demand — no action needed';

  // Bar chart: per-unit predicted demand vs staffed capacity (worst gaps first).
  const chartRows = [...rows].sort((a, b) => (b.gap ?? -Infinity) - (a.gap ?? -Infinity) || 0).slice(0, 12);
  const chartData = {
    labels: chartRows.map((r) => r.unit),
    datasets: [
      {
        label: 'Predicted demand',
        data: chartRows.map((r) => r.predictedDemand),
        backgroundColor: cssVar('--color-healthcare-warning', '#F59E0B'),
        borderRadius: 4,
        maxBarThickness: 18,
      },
      {
        label: 'Staffed capacity',
        data: chartRows.map((r) => r.staffedCapacity),
        backgroundColor: cssVar('--color-healthcare-info', '#0EA5E9'),
        borderRadius: 4,
        maxBarThickness: 18,
      },
    ],
  };
  const chartOptions = {
    plugins: { legend: { display: true, position: 'top', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } },
  };

  const dateSuffix = serviceDate ? ` · ${serviceDate}` : '';

  return (
    <RTDCPageLayout
      title="Resource Planning"
      subtitle={`Predicted demand vs staffed capacity — ${horizon} horizon${dateSuffix}`}
    >
      <div className="flex flex-col gap-4">
        {/* KPI wall */}
        <Section
          title="Planning headline"
          icon="heroicons:scale"
          summary={headline}
          drillHref="/rtdc/predictions/demand"
          drillLabel="Demand forecast"
        >
          <MetricGrid metrics={kpiMetrics} />
        </Section>

        {/* Demand vs staffed capacity chart */}
        <Section
          title="Demand vs staffed capacity"
          icon="heroicons:chart-bar"
          summary="Per-unit predicted demand against beds the staffed line can cover"
        >
          <Panel className="p-4">
            {chartRows.length > 0 ? (
              <div className="h-80">
                <BarChart data={chartData} options={chartOptions} />
              </div>
            ) : (
              <EmptyState message="No predictions recorded for this horizon" />
            )}
          </Panel>
        </Section>

        {/* Recommended staffing table */}
        <Section
          title="Recommended staffing"
          icon="heroicons:clipboard-document-list"
          summary={recs.length > 0 ? `${recs.length} unit${recs.length === 1 ? ' needs' : 's need'} attention · prioritized by gap` : 'Prioritized by gap'}
          drillHref="/rtdc/huddle/service"
          drillLabel="Service huddle"
        >
          <Panel className="overflow-hidden">
            {recs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-healthcare-border dark:border-healthcare-border-dark text-left">
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Unit</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Demand</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Capacity</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Gap</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark text-right">Coverage</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Recommended action</th>
                      <th className="px-4 py-3 font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recs.map((r) => (
                      <tr
                        key={r.unitId}
                        className="border-b border-healthcare-border dark:border-healthcare-border-dark last:border-0 hover:bg-healthcare-background dark:hover:bg-healthcare-background-dark transition-colors duration-200"
                      >
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                              {r.unit}
                            </span>
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              {r.type}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {r.predictedDemand}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {r.staffedCapacity ?? '—'}
                        </td>
                        <td className={`px-4 py-3 text-right tabular-nums font-medium ${r.gap == null ? STATUS_TEXT.neutral : r.gap > 0 ? STATUS_TEXT[r.status] ?? STATUS_TEXT.warning : STATUS_TEXT.success}`}>
                          {r.gap == null ? '—' : r.gap > 0 ? `+${r.gap}` : r.gap}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {r.coverage == null ? '—' : (
                            <span className="inline-flex items-center gap-1">
                              <Icon
                                icon={r.coverage >= 100 ? 'heroicons:check-circle' : 'heroicons:exclamation-triangle'}
                                className={`h-3.5 w-3.5 ${r.coverage >= 100 ? STATUS_TEXT.success : STATUS_TEXT[r.status] ?? STATUS_TEXT.warning}`}
                                aria-hidden="true"
                              />
                              {r.coverage}%
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {r.action}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_BADGE[r.priority] ?? PRIORITY_BADGE.Low}`}>
                            {r.priority}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4">
                <EmptyState message={allClear} />
              </div>
            )}
          </Panel>
        </Section>
      </div>
    </RTDCPageLayout>
  );
}
