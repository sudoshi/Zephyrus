import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

type HarmStatus = 'ok' | 'warning' | 'critical';

interface HarmDomainSummary {
  status: HarmStatus;
  flags: string[];
  [key: string]: unknown;
}

interface PatientHarmRow {
  profileUuid: string;
  patientRef: string;
  unitId: number;
  unitName: string | null;
  unitAbbreviation: string | null;
  bedLabel: string | null;
  criticalCount: number;
  warningCount: number;
  riskScore: number;
  domains: {
    cauti: HarmDomainSummary & { foleyPresent: boolean; foleyDays: number; removalEligible: boolean };
    clabsi: HarmDomainSummary & { centralLinePresent: boolean; lineDays: number; dressingOverdue: boolean; chgOverdue: boolean };
    falls: HarmDomainSummary & { score: number | null; level: string; bedAlarmActive: boolean; sitterAssigned: boolean };
    hapi: HarmDomainSummary & { bradenScore: number | null; turnOverdueMinutes: number | null };
    suicide: HarmDomainSummary & { active: boolean; level: string; ligatureSafeVerified: boolean; continuousObservation: boolean };
    medications: HarmDomainSummary & { highAlertClasses: string[]; doubleCheckDue: boolean; anticoagLabOverdue: boolean; admissionMedRecCompleted: boolean };
  };
  updatedAt: string | null;
}

interface HarmBoardPayload {
  generatedAtIso: string;
  selectedUnitId: number | null;
  units: { unitId: number; name: string; abbreviation: string; type: string }[];
  summary: {
    monitoredPatients: number;
    patientsWithCriticalGaps: number;
    cautiAtRisk: number;
    clabsiAtRisk: number;
    fallsAtRisk: number;
    hapiAtRisk: number;
    suicideWatchActive: number;
    highAlertMedGaps: number;
  };
  patients: PatientHarmRow[];
}

interface Props {
  initialBoard: HarmBoardPayload;
  canManageSafety: boolean;
}

const STATUS_BADGE: Record<HarmStatus, { label: string; cls: string }> = {
  ok: {
    label: 'Aligned',
    cls: 'border-healthcare-success/40 text-healthcare-success dark:border-healthcare-success-dark/40 dark:text-healthcare-success-dark',
  },
  warning: {
    label: 'Due',
    cls: 'border-healthcare-warning/40 text-healthcare-warning dark:border-healthcare-warning-dark/40 dark:text-healthcare-warning-dark',
  },
  critical: {
    label: 'Action Required',
    cls: 'border-healthcare-critical/50 text-healthcare-critical dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark',
  },
};

export default function HarmPrevention({ initialBoard, canManageSafety }: Props) {
  const [unitId, setUnitId] = useState<string>(initialBoard.selectedUnitId ? String(initialBoard.selectedUnitId) : '');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const qc = useQueryClient();

  const { data: board = initialBoard, isFetching } = useQuery<HarmBoardPayload>({
    queryKey: ['safety', 'harm-prevention', unitId],
    queryFn: async () => {
      const res = await axios.get('/api/safety/harm-prevention', {
        params: unitId ? { unit_id: unitId } : undefined,
      });
      return res.data.data;
    },
    initialData: unitId === '' ? initialBoard : undefined,
    refetchInterval: 30_000,
  });

  const actionMutation = useMutation({
    mutationFn: async ({ profileUuid, action }: { profileUuid: string; action: string }) => {
      await axios.post(`/api/safety/harm-prevention/${profileUuid}/action`, { action });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'harm-prevention'] });
    },
  });

  const filteredPatients = board.patients.filter((row) => {
    if (domainFilter === 'all') return true;
    const d = row.domains[domainFilter as keyof PatientHarmRow['domains']];
    return d && d.status !== 'ok';
  });

  const kpis = [
    { key: 'critical', label: 'Patients w/ Critical Gaps', value: board.summary.patientsWithCriticalGaps, tone: board.summary.patientsWithCriticalGaps > 0 ? 'critical' : 'ok' },
    { key: 'cauti', label: 'CAUTI Prevention Due', value: board.summary.cautiAtRisk, tone: board.summary.cautiAtRisk > 0 ? 'warning' : 'ok' },
    { key: 'clabsi', label: 'CLABSI Prevention Due', value: board.summary.clabsiAtRisk, tone: board.summary.clabsiAtRisk > 0 ? 'warning' : 'ok' },
    { key: 'falls', label: 'High Fall Risk Gaps', value: board.summary.fallsAtRisk, tone: board.summary.fallsAtRisk > 0 ? 'warning' : 'ok' },
    { key: 'hapi', label: 'HAPI / Turn Clock Due', value: board.summary.hapiAtRisk, tone: board.summary.hapiAtRisk > 0 ? 'warning' : 'ok' },
    { key: 'suicide', label: 'Behavioral / Suicide Watch', value: board.summary.suicideWatchActive, tone: board.summary.suicideWatchActive > 0 ? 'warning' : 'ok' },
    { key: 'medications', label: 'High-Alert Med / Rec Gaps', value: board.summary.highAlertMedGaps, tone: board.summary.highAlertMedGaps > 0 ? 'warning' : 'ok' },
  ];

  return (
    <AuthenticatedLayout>
      <Head title="Nursing-Sensitive Harm Prevention" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Unit Nursing-Sensitive Harm Prevention
              </h1>
              <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Live mid-shift prevention surveillance across CAUTI, CLABSI, Falls, HAPI, Suicide Safety, and High-Alert Medications (NDNQI / Joint Commission NPG).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Unit
                <select
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="ml-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                >
                  <option value="">All units</option>
                  {board.units.map((u) => (
                    <option key={u.unitId} value={String(u.unitId)}>
                      {u.abbreviation} — {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Harm Focus
                <select
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value)}
                  className="ml-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
                >
                  <option value="all">All domains</option>
                  <option value="cauti">CAUTI (Foley)</option>
                  <option value="clabsi">CLABSI (Central Line)</option>
                  <option value="falls">Falls with Injury</option>
                  <option value="hapi">HAPI (Pressure Injury)</option>
                  <option value="suicide">Suicide / Ligature</option>
                  <option value="medications">High-Alert Meds &amp; Rec</option>
                </select>
              </label>
              {isFetching ? (
                <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  Refreshing…
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {kpis.map((kpi) => (
              <Surface key={kpi.key} className="p-3">
                <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  {kpi.label}
                </p>
                <p
                  className={`mt-1 text-2xl font-semibold tabular-nums ${
                    kpi.tone === 'critical'
                      ? 'text-healthcare-critical dark:text-healthcare-critical-dark'
                      : kpi.tone === 'warning'
                        ? 'text-healthcare-warning dark:text-healthcare-warning-dark'
                        : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'
                  }`}
                >
                  {kpi.value}
                </p>
              </Surface>
            ))}
          </div>

          {filteredPatients.length === 0 ? (
            <Surface className="p-8 text-center">
              <ShieldCheck className="mx-auto size-8 text-healthcare-success dark:text-healthcare-success-dark" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                No active harm-prevention gaps in this scope.
              </p>
              <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Recorded surveillance profiles appear here automatically when clinical feeds or nursing assessments report active lines, catheters, or risk factors.
              </p>
            </Surface>
          ) : (
            <div className="space-y-4">
              {filteredPatients.map((patient) => (
                <Surface
                  key={patient.profileUuid}
                  className={`p-4 ${
                    patient.criticalCount > 0
                      ? 'border-healthcare-critical/50 dark:border-healthcare-critical-dark/50'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-healthcare-border pb-3 dark:border-healthcare-border-dark">
                    <div className="flex items-center gap-3">
                      {patient.criticalCount > 0 ? (
                        <ShieldAlert className="size-5 text-healthcare-critical dark:text-healthcare-critical-dark" aria-hidden="true" />
                      ) : patient.warningCount > 0 ? (
                        <AlertTriangle className="size-5 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="size-5 text-healthcare-success dark:text-healthcare-success-dark" aria-hidden="true" />
                      )}
                      <div>
                        <h2 className="text-base font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {patient.patientRef}
                        </h2>
                        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {patient.unitAbbreviation ?? 'Unit'} {patient.bedLabel ? `· Bed ${patient.bedLabel}` : ''} ·{' '}
                          <span className="tabular-nums">{patient.criticalCount} critical</span> ·{' '}
                          <span className="tabular-nums">{patient.warningCount} due</span>
                        </p>
                      </div>
                    </div>

                    {canManageSafety ? (
                      <div className="flex flex-wrap gap-2">
                        {patient.domains.cauti.foleyPresent ? (
                          <button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ profileUuid: patient.profileUuid, action: 'foley_indication_reviewed' })}
                            className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Log Foley Review
                          </button>
                        ) : null}
                        {patient.domains.hapi.status !== 'ok' ? (
                          <button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ profileUuid: patient.profileUuid, action: 'reposition_completed' })}
                            className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Log Turn / Reposition
                          </button>
                        ) : null}
                        {patient.domains.falls.status !== 'ok' && !patient.domains.falls.bedAlarmActive ? (
                          <button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ profileUuid: patient.profileUuid, action: 'bed_alarm_verified' })}
                            className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Verify Bed Alarm
                          </button>
                        ) : null}
                        {patient.domains.suicide.active && !patient.domains.suicide.ligatureSafeVerified ? (
                          <button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ profileUuid: patient.profileUuid, action: 'ligature_safe_verified' })}
                            className="rounded-md border border-healthcare-critical/50 px-2.5 py-1 text-xs font-medium text-healthcare-critical hover:bg-healthcare-hover dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Verify Ligature-Safe Room
                          </button>
                        ) : null}
                        {patient.domains.medications.doubleCheckDue ? (
                          <button
                            type="button"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ profileUuid: patient.profileUuid, action: 'high_alert_double_checked' })}
                            className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                          >
                            Complete High-Alert Check
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
                    {(
                      [
                        ['CAUTI', patient.domains.cauti],
                        ['CLABSI', patient.domains.clabsi],
                        ['Falls', patient.domains.falls],
                        ['HAPI', patient.domains.hapi],
                        ['Suicide Safety', patient.domains.suicide],
                        ['High-Alert Meds', patient.domains.medications],
                      ] as const
                    ).map(([label, dom]) => {
                      const badge = STATUS_BADGE[dom.status];
                      return (
                        <div
                          key={label}
                          className="rounded-md border border-healthcare-border bg-healthcare-background p-2.5 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                              {label}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          {dom.flags.length > 0 ? (
                            <ul className="mt-2 space-y-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              {dom.flags.map((flag) => (
                                <li key={flag}>• {flag}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              No open bundle gaps
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Surface>
              ))}
            </div>
          )}
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
