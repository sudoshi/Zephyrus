import { useState, type FormEvent } from 'react';
import { Head } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Activity, AlertTriangle, CheckCircle2, Clock, ShieldAlert, Siren } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface DeteriorationEventItem {
  deteriorationUuid: string;
  patientRef: string;
  unitId: number;
  unitAbbreviation: string | null;
  bedLabel: string | null;
  news2Score: number;
  singleParamRed: boolean;
  riskBand: 'incomplete' | 'low' | 'low_medium' | 'medium' | 'high';
  completeness: 'complete' | 'incomplete';
  missingVitals: string[];
  spo2Scale: 'scale_1' | 'scale_2';
  supplementalO2: boolean;
  sepsisScreenRecommended: boolean;
  vitals: {
    respiratoryRate: number | null;
    spo2: number | null;
    systolicBp: number | null;
    heartRate: number | null;
    temperatureC: number | null;
    acvpu: string | null;
  };
  rrtStatus: 'none' | 'triggered' | 'dispatched' | 'bedside' | 'resolved';
  rrtResponseMinutes: number | null;
  rrtOutcome: string | null;
  observedAt: string | null;
}

interface SepsisBundleItem {
  bundleUuid: string;
  patientRef: string;
  unitId: number;
  unitAbbreviation: string | null;
  timeZeroAt: string;
  triggerSource: string;
  status: string;
  bundleStatus: 'on_track' | 'due_soon' | 'breached' | 'compliant';
  minutesRemaining3h: number;
  minutesRemaining1hAbx: number;
  missingElements: string[];
  hypotensionOrLactateGe4: boolean;
  lactateValue: number | null;
  milestones: {
    lactateDrawnAt: string | null;
    repeatLactateAt: string | null;
    bloodCulturesAt: string | null;
    broadSpectrumAbxAt: string | null;
    fluidsInitiatedAt: string | null;
    fluidsCompletedAt: string | null;
    vasopressorStartedAt: string | null;
  };
}

interface BoardPayload {
  generatedAtIso: string;
  selectedUnitId: number | null;
  units: { unitId: number; name: string; abbreviation: string }[];
  summary: {
    monitored: number;
    highRiskNews2: number;
    mediumOrRedParam: number;
    activeRrts: number;
    activeSepsisBundles: number;
    sep1AtRiskOrBreached: number;
  };
  deteriorationEvents: DeteriorationEventItem[];
  sepsisBundles: SepsisBundleItem[];
}

interface Props {
  initialBoard: BoardPayload;
  canManageSafety: boolean;
}

const BAND_META: Record<DeteriorationEventItem['riskBand'], { label: string; cls: string }> = {
  high: { label: 'High (RRT)', cls: 'border-healthcare-critical/50 text-healthcare-critical dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark' },
  medium: { label: 'Medium (Urgent)', cls: 'border-healthcare-warning/50 text-healthcare-warning dark:border-healthcare-warning-dark/50 dark:text-healthcare-warning-dark' },
  low_medium: { label: 'Red Single Param', cls: 'border-healthcare-warning/50 text-healthcare-warning dark:border-healthcare-warning-dark/50 dark:text-healthcare-warning-dark' },
  incomplete: { label: 'Incomplete Vitals', cls: 'border-healthcare-info/50 text-healthcare-info dark:border-healthcare-info-dark/50 dark:text-healthcare-info-dark' },
  low: { label: 'Low', cls: 'border-healthcare-success/40 text-healthcare-success dark:border-healthcare-success-dark/40 dark:text-healthcare-success-dark' },
};

export default function Deterioration({ initialBoard, canManageSafety }: Props) {
  const qc = useQueryClient();
  const [unitId, setUnitId] = useState<string>(initialBoard.selectedUnitId ? String(initialBoard.selectedUnitId) : '');
  const [patientRef, setPatientRef] = useState('');
  const [obsUnitId, setObsUnitId] = useState<string>(initialBoard.units[0] ? String(initialBoard.units[0].unitId) : '');
  const [rr, setRr] = useState('18');
  const [spo2, setSpo2] = useState('96');
  const [sbp, setSbp] = useState('118');
  const [hr, setHr] = useState('84');
  const [temp, setTemp] = useState('37.0');
  const [acvpu, setAcvpu] = useState('alert');
  const [spo2Scale, setSpo2Scale] = useState<'scale_1' | 'scale_2'>('scale_1');
  const [suppO2, setSuppO2] = useState(false);

  const { data: board = initialBoard } = useQuery<BoardPayload>({
    queryKey: ['safety', 'deterioration', unitId],
    queryFn: async () => {
      const res = await axios.get('/api/safety/deterioration', {
        params: unitId ? { unit_id: unitId } : undefined,
      });
      return res.data.data;
    },
    initialData: unitId === '' ? initialBoard : undefined,
    refetchInterval: 20_000,
  });

  const recordObsMutation = useMutation({
    mutationFn: async () => {
      await axios.post('/api/safety/deterioration/observations', {
        patient_ref: patientRef.trim(),
        unit_id: Number(obsUnitId),
        respiratory_rate: rr !== '' ? Number(rr) : null,
        spo2: spo2 !== '' ? Number(spo2) : null,
        spo2_scale: spo2Scale,
        supplemental_o2: suppO2,
        systolic_bp: sbp !== '' ? Number(sbp) : null,
        heart_rate: hr !== '' ? Number(hr) : null,
        temperature_c: temp !== '' ? Number(temp) : null,
        acvpu,
      });
    },
    onSuccess: () => {
      setPatientRef('');
      void qc.invalidateQueries({ queryKey: ['safety', 'deterioration'] });
    },
  });

  const rrtMutation = useMutation({
    mutationFn: async ({ uuid, action }: { uuid: string; action: 'trigger' | 'dispatch' | 'arrive' | 'resolve' }) => {
      await axios.post(`/api/safety/deterioration/${uuid}/rrt`, { action });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'deterioration'] });
    },
  });

  const openSepsisMutation = useMutation({
    mutationFn: async ({ patientRef: ref, unitId: uId }: { patientRef: string; unitId: number }) => {
      await axios.post('/api/safety/sepsis-bundles', {
        patient_ref: ref,
        unit_id: uId,
        trigger_source: 'news2_screen',
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'deterioration'] });
    },
  });

  const milestoneMutation = useMutation({
    mutationFn: async ({ bundleUuid, milestone }: { bundleUuid: string; milestone: string }) => {
      await axios.post(`/api/safety/sepsis-bundles/${bundleUuid}/milestones`, { milestone });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'deterioration'] });
    },
  });

  function submitObservation(e: FormEvent) {
    e.preventDefault();
    if (!patientRef.trim() || !obsUnitId) return;
    recordObsMutation.mutate();
  }

  return (
    <AuthenticatedLayout>
      <Head title="Inpatient NEWS2 & SEP-1 Surveillance" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Inpatient Deterioration (NEWS2) &amp; Live SEP-1 Sepsis Surveillance
              </h1>
              <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Real-time failure-to-rescue surveillance enforcing RCP NEWS2 Scale 1/2, single-parameter red escalation, Rapid Response Team timing, and CMS SEP-1 1h/3h bundle countdowns.
              </p>
            </div>
            <select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
            >
              <option value="">All units</option>
              {board.units.map((u) => (
                <option key={u.unitId} value={String(u.unitId)}>{u.abbreviation} — {u.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Active RRTs</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${board.summary.activeRrts > 0 ? 'text-healthcare-critical dark:text-healthcare-critical-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{board.summary.activeRrts}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">High NEWS2 (≥7)</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${board.summary.highRiskNews2 > 0 ? 'text-healthcare-critical dark:text-healthcare-critical-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{board.summary.highRiskNews2}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Medium / Red Param</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${board.summary.mediumOrRedParam > 0 ? 'text-healthcare-warning dark:text-healthcare-warning-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{board.summary.mediumOrRedParam}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Active SEP-1 Bundles</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{board.summary.activeSepsisBundles}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">SEP-1 Due / Breached</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${board.summary.sep1AtRiskOrBreached > 0 ? 'text-healthcare-critical dark:text-healthcare-critical-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{board.summary.sep1AtRiskOrBreached}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Monitored Events</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{board.summary.monitored}</p>
            </Surface>
          </div>

          {canManageSafety ? (
            <Surface className="p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                <Activity className="size-4" aria-hidden="true" /> Record Bedside NEWS2 Vital Set
              </h2>
              <form onSubmit={submitObservation} className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-6">
                <input value={patientRef} onChange={(e) => setPatientRef(e.target.value)} placeholder="Patient Ref" required className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <select value={obsUnitId} onChange={(e) => setObsUnitId(e.target.value)} className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
                  {board.units.map((u) => <option key={u.unitId} value={String(u.unitId)}>{u.abbreviation}</option>)}
                </select>
                <input type="number" step="0.1" value={rr} onChange={(e) => setRr(e.target.value)} placeholder="RR (/min)" className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <input type="number" step="0.1" value={spo2} onChange={(e) => setSpo2(e.target.value)} placeholder="SpO2 (%)" className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <input type="number" step="1" value={sbp} onChange={(e) => setSbp(e.target.value)} placeholder="SBP (mmHg)" className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <input type="number" step="1" value={hr} onChange={(e) => setHr(e.target.value)} placeholder="HR (bpm)" className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} placeholder="Temp (°C)" className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-background-dark" />
                <select value={acvpu} onChange={(e) => setAcvpu(e.target.value)} className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
                  <option value="alert">ACVPU: Alert</option>
                  <option value="confusion">ACVPU: New Confusion</option>
                  <option value="voice">ACVPU: Voice</option>
                  <option value="pain">ACVPU: Pain</option>
                  <option value="unresponsive">ACVPU: Unresponsive</option>
                </select>
                <select value={spo2Scale} onChange={(e) => setSpo2Scale(e.target.value as 'scale_1' | 'scale_2')} className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
                  <option value="scale_1">SpO2 Scale 1</option>
                  <option value="scale_2">SpO2 Scale 2 (COPD)</option>
                </select>
                <label className="flex items-center gap-2 text-xs font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  <input type="checkbox" checked={suppO2} onChange={(e) => setSuppO2(e.target.checked)} />
                  Supplemental O2 (+2)
                </label>
                <button type="submit" disabled={recordObsMutation.isPending} className="rounded-md bg-healthcare-primary px-3 py-1.5 text-sm font-medium text-white md:col-span-2 disabled:opacity-50">
                  Score &amp; Record NEWS2
                </button>
              </form>
            </Surface>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Surface className="p-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                <Siren className="size-4" aria-hidden="true" /> Live NEWS2 &amp; Rapid Response Queue
              </h2>
              <div className="mt-3 space-y-3">
                {board.deteriorationEvents.length === 0 ? (
                  <p className="py-6 text-center text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    No inpatient deterioration events recorded in this scope.
                  </p>
                ) : (
                  board.deteriorationEvents.map((ev) => {
                    const meta = BAND_META[ev.riskBand];
                    return (
                      <div key={ev.deteriorationUuid} className="rounded-md border border-healthcare-border bg-healthcare-background p-3 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {ev.riskBand === 'high' ? (
                              <ShieldAlert className="size-4 text-healthcare-critical dark:text-healthcare-critical-dark" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="size-4 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                            )}
                            <span className="text-sm font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                              {ev.patientRef}
                            </span>
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              {ev.unitAbbreviation ?? 'Unit'} {ev.bedLabel ? `· ${ev.bedLabel}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                              NEWS2 {ev.news2Score}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${meta.cls}`}>
                              {meta.label}
                            </span>
                          </div>
                        </div>

                        <p className="mt-2 text-xs tabular-nums text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          RR {ev.vitals.respiratoryRate ?? '—'} · SpO2 {ev.vitals.spo2 ?? '—'}% ({ev.spo2Scale === 'scale_2' ? 'Scale 2' : 'Scale 1'}{ev.supplementalO2 ? ', O2' : ''}) · SBP {ev.vitals.systolicBp ?? '—'} · HR {ev.vitals.heartRate ?? '—'} · Temp {ev.vitals.temperatureC ?? '—'}°C · ACVPU {ev.vitals.acvpu ?? '—'}
                        </p>

                        {canManageSafety ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {ev.rrtStatus === 'none' ? (
                              <button
                                type="button"
                                onClick={() => rrtMutation.mutate({ uuid: ev.deteriorationUuid, action: 'trigger' })}
                                className="rounded-md border border-healthcare-critical/50 px-2.5 py-1 text-xs font-medium text-healthcare-critical dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark"
                              >
                                Activate RRT
                              </button>
                            ) : ev.rrtStatus !== 'resolved' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => rrtMutation.mutate({ uuid: ev.deteriorationUuid, action: 'arrive' })}
                                  className="rounded-md border border-healthcare-border px-2.5 py-1 text-xs font-medium dark:border-healthcare-border-dark"
                                >
                                  Mark RRT Bedside
                                </button>
                                <button
                                  type="button"
                                  onClick={() => rrtMutation.mutate({ uuid: ev.deteriorationUuid, action: 'resolve' })}
                                  className="rounded-md bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-white"
                                >
                                  Resolve RRT
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-healthcare-success dark:text-healthcare-success-dark">
                                RRT Resolved ({ev.rrtResponseMinutes ?? '—'}m response)
                              </span>
                            )}
                            {ev.sepsisScreenRecommended ? (
                              <button
                                type="button"
                                onClick={() => openSepsisMutation.mutate({ patientRef: ev.patientRef, unitId: ev.unitId })}
                                className="rounded-md border border-healthcare-warning/50 px-2.5 py-1 text-xs font-medium text-healthcare-warning dark:border-healthcare-warning-dark/50 dark:text-healthcare-warning-dark"
                              >
                                Start SEP-1 Bundle
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </Surface>

            <Surface className="p-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                <Clock className="size-4" aria-hidden="true" /> Live CMS SEP-1 Sepsis Bundles (1h / 3h Clock)
              </h2>
              <div className="mt-3 space-y-3">
                {board.sepsisBundles.length === 0 ? (
                  <p className="py-6 text-center text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    No active sepsis bundles in this scope.
                  </p>
                ) : (
                  board.sepsisBundles.map((b) => (
                    <div key={b.bundleUuid} className="rounded-md border border-healthcare-border bg-healthcare-background p-3 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                            {b.patientRef}
                          </span>
                          <span className="ml-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            {b.unitAbbreviation ?? 'Unit'} · {b.triggerSource.replaceAll('_', ' ')}
                          </span>
                        </div>
                        <span
                          className={`rounded border px-2 py-0.5 text-xs font-medium tabular-nums ${
                            b.bundleStatus === 'compliant'
                              ? 'border-healthcare-success/40 text-healthcare-success dark:border-healthcare-success-dark/40 dark:text-healthcare-success-dark'
                              : b.bundleStatus === 'breached'
                                ? 'border-healthcare-critical/50 text-healthcare-critical dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark'
                                : 'border-healthcare-warning/50 text-healthcare-warning dark:border-healthcare-warning-dark/50 dark:text-healthcare-warning-dark'
                          }`}
                        >
                          {b.bundleStatus === 'compliant'
                            ? '3h Bundle Complete'
                            : b.minutesRemaining3h < 0
                              ? `Overdue ${Math.abs(b.minutesRemaining3h)}m`
                              : `${b.minutesRemaining3h}m left (3h)`}
                        </span>
                      </div>

                      {b.missingElements.length > 0 ? (
                        <p className="mt-2 text-xs text-healthcare-warning dark:text-healthcare-warning-dark">
                          Pending: {b.missingElements.join(' · ')}
                        </p>
                      ) : (
                        <p className="mt-2 flex items-center gap-1 text-xs text-healthcare-success dark:text-healthcare-success-dark">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" /> All required 3-hour SEP-1 elements documented
                        </p>
                      )}

                      {canManageSafety && b.status === 'active' ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!b.milestones.lactateDrawnAt ? (
                            <button type="button" onClick={() => milestoneMutation.mutate({ bundleUuid: b.bundleUuid, milestone: 'lactate' })} className="rounded border border-healthcare-border px-2 py-1 text-xs font-medium dark:border-healthcare-border-dark">
                              Log Lactate
                            </button>
                          ) : null}
                          {!b.milestones.bloodCulturesAt ? (
                            <button type="button" onClick={() => milestoneMutation.mutate({ bundleUuid: b.bundleUuid, milestone: 'blood_cultures' })} className="rounded border border-healthcare-border px-2 py-1 text-xs font-medium dark:border-healthcare-border-dark">
                              Log Blood Cultures
                            </button>
                          ) : null}
                          {!b.milestones.broadSpectrumAbxAt ? (
                            <button type="button" onClick={() => milestoneMutation.mutate({ bundleUuid: b.bundleUuid, milestone: 'broad_spectrum_abx' })} className="rounded border border-healthcare-border px-2 py-1 text-xs font-medium dark:border-healthcare-border-dark">
                              Log Broad-Spectrum Abx
                            </button>
                          ) : null}
                          {b.hypotensionOrLactateGe4 && !b.milestones.fluidsInitiatedAt ? (
                            <button type="button" onClick={() => milestoneMutation.mutate({ bundleUuid: b.bundleUuid, milestone: 'fluids_initiated' })} className="rounded border border-healthcare-border px-2 py-1 text-xs font-medium dark:border-healthcare-border-dark">
                              Log 30mL/kg Fluids
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </Surface>
          </div>
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
