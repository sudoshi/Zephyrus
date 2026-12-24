import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, Globe2, Lock, Scale, Sparkles } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface StratumRow {
  code: string;
  label: string;
  n: number | null;
  suppressed: boolean;
  avgEdWaitMin: number | null;
  avgBoardingHrs: number | null;
  sep1CompliancePct: number | null;
  avgDischargeDelayHrs: number | null;
  readmission30dPct: number | null;
}

interface DisparityAlert {
  id: string;
  dimension: string;
  stratum: string;
  metric: string;
  stratumValue: string;
  baselineValue: string;
  gap: string;
  severity: 'warning' | 'critical';
  suggestedPdsaTitle: string;
  suggestedObjective: string;
}

interface EquityLensData {
  generatedAt: string;
  privacyGuardrail: {
    minCellSize: number;
    policy: string;
  };
  summary: {
    totalCohort: number;
    interpreterNeededCount: number;
    interpreterCoveragePct: number;
    sdohPositiveCount: number;
    activeDisparityAlerts: number;
    baseline: {
      avgEdWaitMin: number | null;
      avgBoardingHrs: number | null;
      sep1CompliancePct: number | null;
      avgDischargeDelayHrs: number | null;
      readmission30dPct: number | null;
    };
  };
  disparityAlerts: DisparityAlert[];
  strata: {
    language: StratumRow[];
    raceEthnicity: StratumRow[];
    payer: StratumRow[];
    sdoh: StratumRow[];
  };
  units: { id: number; name: string; code: string | null }[];
}

interface Props {
  initialLens: EquityLensData;
  canManageSafety: boolean;
}

function StratumTable({ title, rows }: { title: string; rows: StratumRow[] }) {
  return (
    <Surface className="p-4">
      <h2 className="mb-3 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          No stratified encounters recorded.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
                <th className="py-2 pr-3 font-medium">Stratum</th>
                <th className="px-2 py-2 text-right font-medium">Cohort (n)</th>
                <th className="px-2 py-2 text-right font-medium">ED Wait</th>
                <th className="px-2 py-2 text-right font-medium">Boarding</th>
                <th className="px-2 py-2 text-right font-medium">SEP-1</th>
                <th className="px-2 py-2 text-right font-medium">DC Delay</th>
                <th className="pl-2 py-2 text-right font-medium">30d Readmit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
              {rows.map((r) => (
                <tr key={r.code}>
                  <td className="py-2 pr-3 font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    {r.label}
                  </td>
                  {r.suppressed ? (
                    <td
                      colSpan={6}
                      className="px-2 py-2 text-right italic text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        Suppressed (n &lt; 5 privacy guardrail)
                      </span>
                    </td>
                  ) : (
                    <>
                      <td className="px-2 py-2 text-right tabular-nums">{r.n}</td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {r.avgEdWaitMin !== null ? `${r.avgEdWaitMin}m` : '—'}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {r.avgBoardingHrs !== null ? `${r.avgBoardingHrs}h` : '—'}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {r.sep1CompliancePct !== null ? `${r.sep1CompliancePct}%` : '—'}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">
                        {r.avgDischargeDelayHrs !== null ? `${r.avgDischargeDelayHrs}h` : '—'}
                      </td>
                      <td className="pl-2 py-2 text-right tabular-nums">
                        {r.readmission30dPct !== null ? `${r.readmission30dPct}%` : '—'}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Surface>
  );
}

export default function HealthEquity({ initialLens, canManageSafety }: Props) {
  const [unitFilter, setUnitFilter] = useState('');
  const [createdPdsa, setCreatedPdsa] = useState<{ id: number; title: string; href: string } | null>(null);

  const { data } = useQuery<EquityLensData>({
    queryKey: ['safety-health-equity', unitFilter],
    queryFn: async () => {
      const res = await axios.get('/api/safety/health-equity', {
        params: unitFilter ? { unit_id: unitFilter } : undefined,
      });
      return res.data.data;
    },
    initialData: initialLens,
  });

  const launchPdsaMutation = useMutation({
    mutationFn: async (alert: DisparityAlert) => {
      const res = await axios.post('/api/safety/health-equity/pdsa', {
        unit_id: unitFilter ? Number(unitFilter) : null,
        title: alert.suggestedPdsaTitle,
        objective: alert.suggestedObjective,
        rationale: `${alert.dimension} disparity detected on ${alert.metric}: ${alert.stratum} (${alert.stratumValue}) vs cohort baseline (${alert.baselineValue}).`,
      });
      return res.data.data;
    },
    onSuccess: (cycle) => {
      setCreatedPdsa(cycle);
    },
  });

  return (
    <AuthenticatedLayout>
      <Head title="Health Equity & SDOH Disparity Lens" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Health Equity &amp; SDOH Disparity Lens
              </h1>
              <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Joint Commission NPG &amp; CMS stratified quality surveillance across language/interpreter access, race/ethnicity, payer, and SDOH barriers.
              </p>
            </div>
            <select
              aria-label="Filter by unit"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            >
              <option value="">All Units (House-Wide)</option>
              {data.units.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-2 text-xs text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-secondary-dark">
            <Lock className="h-3.5 w-3.5 text-healthcare-primary" />
            <span>{data.privacyGuardrail.policy}</span>
          </div>

          {createdPdsa && (
            <div className="flex items-center justify-between rounded-md border border-healthcare-success/40 bg-healthcare-success/10 px-3 py-2 text-xs text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-healthcare-success" />
                Launched Equity PDSA Cycle #{createdPdsa.id}: {createdPdsa.title}
              </span>
              <Link href={createdPdsa.href} className="font-medium text-healthcare-primary underline">
                Open PDSA Cycle
              </Link>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Scale className="h-4 w-4 text-healthcare-primary" />
                Stratified Cohort
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{data.summary.totalCohort}</div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Globe2 className="h-4 w-4 text-healthcare-info" />
                Interpreter Coverage
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{data.summary.interpreterCoveragePct}%</div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Sparkles className="h-4 w-4 text-healthcare-warning" />
                SDOH-Positive Encounters
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{data.summary.sdohPositiveCount}</div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <AlertTriangle className="h-4 w-4 text-healthcare-critical" />
                Statistically Flagged Gaps
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{data.summary.activeDisparityAlerts}</div>
            </Surface>
          </div>

          {/* Detected Disparities */}
          {data.disparityAlerts.length > 0 && (
            <Surface className="p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                <AlertTriangle className="h-4 w-4 text-healthcare-critical" />
                Actionable Disparity Gaps Detected
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {data.disparityAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-md border border-healthcare-critical/40 bg-healthcare-critical/5 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {alert.dimension}: {alert.stratum}
                      </span>
                      <span className="rounded bg-healthcare-critical/15 px-1.5 py-0.5 text-xs font-medium uppercase text-healthcare-critical">
                        {alert.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      {alert.metric}: <strong>{alert.stratumValue}</strong> vs baseline{' '}
                      <strong>{alert.baselineValue}</strong> ({alert.gap})
                    </p>
                    {canManageSafety && (
                      <button
                        type="button"
                        onClick={() => launchPdsaMutation.mutate(alert)}
                        disabled={launchPdsaMutation.isPending}
                        className="mt-2 rounded bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                      >
                        Launch Equity PDSA Cycle
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Surface>
          )}

          {/* Stratified Tables */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <StratumTable title="Language &amp; Interpreter Access" rows={data.strata.language} />
            <StratumTable title="Social Determinants of Health (SDOH) Barriers" rows={data.strata.sdoh} />
            <StratumTable title="Race &amp; Ethnicity Stratification" rows={data.strata.raceEthnicity} />
            <StratumTable title="Payer Mix Stratification" rows={data.strata.payer} />
          </div>
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
