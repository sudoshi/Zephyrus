import { useState, type FormEvent } from 'react';
import { Head } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  BellRing,
  CheckCircle2,
  Clock,
  HeartPulse,
  PhoneCall,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface EncounterRow {
  encounterId: number;
  patientRef: string;
  unitId: number;
  unitName: string;
  unitCode: string | null;
  admittedAt: string | null;
  expectedDischargeDate: string | null;
  dischargeOrderAt: string | null;
  orderWaitMinutes: number | null;
  externalBedAssignedAt: string | null;
  eddStatus: 'green' | 'yellow' | 'red';
  targetBefore11am: boolean;
  virtualDischargeNurseAssigned: boolean;
  teachBackCompletedAt: string | null;
}

interface FamilyEscalation {
  id: number;
  encounterId: number | null;
  unitId: number | null;
  unitName: string;
  sourceChannel: string;
  concernCategory: string;
  urgency: 'routine' | 'urgent' | 'condition_help_stat';
  summary: string;
  teachBackGap: boolean;
  status: 'open' | 'acknowledged' | 'bedside_huddle_active' | 'resolved';
  hroEscalationId: number | null;
  hroTargetTier: number | null;
  hroEscalationStatus: string | null;
  linkedSafetyEventId: number | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string | null;
}

interface WorkspaceData {
  generatedAt: string;
  summary: {
    activeEncounters: number;
    eddGreen: number;
    eddYellow: number;
    eddRed: number;
    before11amTargetCount: number;
    before11amSharePct: number;
    vdnAssignedCount: number;
    teachBackCompletionPct: number;
    activeDischargeOrders: number;
    avgDischargeOrderWaitMin: number | null;
    openConditionHelp: number;
    statConditionHelpOpen: number;
  };
  encounters: EncounterRow[];
  familyEscalations: FamilyEscalation[];
  units: { id: number; name: string; code: string | null }[];
}

interface Props {
  initialWorkspace: WorkspaceData;
  canManageSafety: boolean;
}

export default function DischargeAndFamilyBridge({ initialWorkspace, canManageSafety }: Props) {
  const queryClient = useQueryClient();
  const [unitFilter, setUnitFilter] = useState('');
  const [activeTab, setActiveTab] = useState<'discharge' | 'family'>('discharge');
  const [escUnitId, setEscUnitId] = useState('');
  const [escChannel, setEscChannel] = useState('nightingale_app');
  const [escCategory, setEscCategory] = useState('clinical_worsening');
  const [escUrgency, setEscUrgency] = useState('condition_help_stat');
  const [escSummary, setEscSummary] = useState('');
  const [teachBackGap, setTeachBackGap] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const { data } = useQuery<WorkspaceData>({
    queryKey: ['safety-discharge-bridge', unitFilter],
    queryFn: async () => {
      const res = await axios.get('/api/safety/discharge-bridge', {
        params: unitFilter ? { unit_id: unitFilter } : undefined,
      });
      return res.data.data;
    },
    initialData: initialWorkspace,
  });

  const updateClockMutation = useMutation({
    mutationFn: async (payload: { encounterId: number; body: Record<string, unknown> }) => {
      await axios.patch(`/api/safety/discharge-bridge/encounters/${payload.encounterId}`, payload.body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-discharge-bridge'] });
    },
  });

  const createEscalationMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post('/api/safety/family-escalations', {
        unit_id: escUnitId ? Number(escUnitId) : null,
        source_channel: escChannel,
        concern_category: escCategory,
        urgency: escUrgency,
        summary: escSummary,
        teach_back_gap: teachBackGap,
      });
      return res.data.data as FamilyEscalation;
    },
    onSuccess: (created) => {
      setEscSummary('');
      setTeachBackGap(false);
      setBanner(
        `Family escalation logged and auto-bridged to HRO Tier ${created.hroTargetTier ?? 2} Safety Huddle.`,
      );
      queryClient.invalidateQueries({ queryKey: ['safety-discharge-bridge'] });
    },
  });

  const transitionEscalationMutation = useMutation({
    mutationFn: async (payload: { id: number; status: string; resolution_note?: string }) => {
      await axios.patch(`/api/safety/family-escalations/${payload.id}`, {
        status: payload.status,
        resolution_note: payload.resolution_note,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-discharge-bridge'] });
    },
  });

  const handleSubmitEscalation = (e: FormEvent) => {
    e.preventDefault();
    if (!escSummary.trim()) return;
    createEscalationMutation.mutate();
  };

  return (
    <AuthenticatedLayout>
      <Head title="Discharge-Clock Precision & Family Safety Bridge" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Discharge-Clock Precision &amp; Nightingale Family Safety Bridge
              </h1>
              <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Yale-style EDD Red/Yellow/Green 11:00 AM discharge smoothing, Virtual Discharge Nurse assignments, discharge-order latency, and Nightingale Condition-Help escalations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by unit"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="rounded-md border border-healthcare-border bg-healthcare-surface px-3 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <option value="">All Units</option>
                {data.units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.name}
                  </option>
                ))}
              </select>
              <div className="inline-flex rounded-md border border-healthcare-border bg-healthcare-surface p-0.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
                <button
                  type="button"
                  onClick={() => setActiveTab('discharge')}
                  className={`rounded px-3 py-1 text-xs font-medium ${
                    activeTab === 'discharge'
                      ? 'bg-healthcare-primary text-white'
                      : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                  }`}
                >
                  EDD &amp; 11:00 AM Smoothing
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('family')}
                  className={`rounded px-3 py-1 text-xs font-medium ${
                    activeTab === 'family'
                      ? 'bg-healthcare-primary text-white'
                      : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                  }`}
                >
                  Condition Help &amp; Family Bridge ({data.summary.openConditionHelp})
                </button>
              </div>
            </div>
          </div>

          {banner && (
            <div className="flex items-center justify-between rounded-md border border-healthcare-success/40 bg-healthcare-success/10 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-healthcare-success" />
                {banner}
              </span>
              <button type="button" onClick={() => setBanner(null)} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <Surface className="p-3">
              <div className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                EDD Green / Yellow / Red
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums">
                <span className="text-healthcare-success">{data.summary.eddGreen}</span> /{' '}
                <span className="text-healthcare-warning">{data.summary.eddYellow}</span> /{' '}
                <span className="text-healthcare-critical">{data.summary.eddRed}</span>
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Clock className="h-3.5 w-3.5 text-healthcare-primary" />
                11:00 AM Targets
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {data.summary.before11amTargetCount}{' '}
                <span className="text-xs font-normal text-healthcare-text-secondary">
                  ({data.summary.before11amSharePct}%)
                </span>
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <UserCheck className="h-3.5 w-3.5 text-healthcare-info" />
                Virtual Discharge RN
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{data.summary.vdnAssignedCount}</div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Sparkles className="h-3.5 w-3.5 text-healthcare-success" />
                Teach-Back Complete
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{data.summary.teachBackCompletionPct}%</div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <HeartPulse className="h-3.5 w-3.5 text-healthcare-warning" />
                Order→DC Wait
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {data.summary.avgDischargeOrderWaitMin !== null ? `${data.summary.avgDischargeOrderWaitMin}m` : '—'}
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-1.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <BellRing className="h-3.5 w-3.5 text-healthcare-critical" />
                Open Condition Help
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {data.summary.openConditionHelp}
                {data.summary.statConditionHelpOpen > 0 && (
                  <span className="ml-1.5 text-xs font-semibold text-healthcare-critical">
                    ({data.summary.statConditionHelpOpen} STAT)
                  </span>
                )}
              </div>
            </Surface>
          </div>

          {activeTab === 'discharge' ? (
            <Surface className="p-4">
              <h2 className="mb-3 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                Active Inpatient Discharge-Clock &amp; EDD Smoothing Roster ({data.encounters.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-healthcare-border text-healthcare-text-secondary dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark">
                      <th className="py-2 pr-3 font-medium">Encounter</th>
                      <th className="px-2 py-2 font-medium">Unit</th>
                      <th className="px-2 py-2 font-medium">EDD</th>
                      <th className="px-2 py-2 font-medium">11:00 AM</th>
                      <th className="px-2 py-2 font-medium">VDN</th>
                      <th className="px-2 py-2 font-medium">DC Order Clock</th>
                      <th className="px-2 py-2 font-medium">Teach-Back</th>
                      {canManageSafety && <th className="pl-2 py-2 text-right font-medium">Quick Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                    {data.encounters.map((enc) => (
                      <tr key={enc.encounterId}>
                        <td className="py-2 pr-3 font-mono font-medium">
                          #{enc.encounterId}{' '}
                          <span className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            ({enc.patientRef})
                          </span>
                        </td>
                        <td className="px-2 py-2">{enc.unitName}</td>
                        <td className="px-2 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium uppercase ${
                              enc.eddStatus === 'green'
                                ? 'bg-healthcare-success/15 text-healthcare-success'
                                : enc.eddStatus === 'red'
                                  ? 'bg-healthcare-critical/15 text-healthcare-critical'
                                  : 'bg-healthcare-warning/15 text-healthcare-warning'
                            }`}
                          >
                            {enc.eddStatus}
                          </span>
                        </td>
                        <td className="px-2 py-2">{enc.targetBefore11am ? 'Target' : '—'}</td>
                        <td className="px-2 py-2">{enc.virtualDischargeNurseAssigned ? 'Assigned' : '—'}</td>
                        <td className="px-2 py-2 tabular-nums">
                          {enc.orderWaitMinutes !== null ? `${enc.orderWaitMinutes}m ago` : 'Not ordered'}
                        </td>
                        <td className="px-2 py-2">
                          {enc.teachBackCompletedAt ? (
                            <span className="text-healthcare-success">Completed</span>
                          ) : (
                            <span className="text-healthcare-text-secondary">Pending</span>
                          )}
                        </td>
                        {canManageSafety && (
                          <td className="pl-2 py-2 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1">
                              {enc.eddStatus !== 'green' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateClockMutation.mutate({
                                      encounterId: enc.encounterId,
                                      body: { edd_status: 'green', target_discharge_before_11am: true },
                                    })
                                  }
                                  className="rounded border border-healthcare-success/40 px-1.5 py-0.5 text-xs text-healthcare-success"
                                >
                                  Green 11AM
                                </button>
                              )}
                              {!enc.virtualDischargeNurseAssigned && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateClockMutation.mutate({
                                      encounterId: enc.encounterId,
                                      body: { virtual_discharge_nurse_assigned: true },
                                    })
                                  }
                                  className="rounded border border-healthcare-primary/40 px-1.5 py-0.5 text-xs text-healthcare-primary"
                                >
                                  Assign VDN
                                </button>
                              )}
                              {!enc.dischargeOrderAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateClockMutation.mutate({
                                      encounterId: enc.encounterId,
                                      body: { stamp_discharge_order: true },
                                    })
                                  }
                                  className="rounded border border-healthcare-border px-1.5 py-0.5 text-xs dark:border-healthcare-border-dark"
                                >
                                  Stamp DC Order
                                </button>
                              )}
                              {!enc.teachBackCompletedAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateClockMutation.mutate({
                                      encounterId: enc.encounterId,
                                      body: { mark_teach_back_complete: true },
                                    })
                                  }
                                  className="rounded border border-healthcare-border px-1.5 py-0.5 text-xs dark:border-healthcare-border-dark"
                                >
                                  Teach-Back Done
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {canManageSafety && (
                <Surface className="p-4 lg:col-span-1">
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <PhoneCall className="h-4 w-4 text-healthcare-critical" />
                    Log Condition Help / Family Concern
                  </h2>
                  <form onSubmit={handleSubmitEscalation} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs text-healthcare-text-secondary">Unit</label>
                      <select
                        value={escUnitId}
                        onChange={(e) => setEscUnitId(e.target.value)}
                        className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                      >
                        <option value="">Select Unit</option>
                        {data.units.map((u) => (
                          <option key={u.id} value={String(u.id)}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary">Channel</label>
                        <select
                          value={escChannel}
                          onChange={(e) => setEscChannel(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="nightingale_app">Nightingale App</option>
                          <option value="bedside_call">Bedside Condition Help</option>
                          <option value="family_portal">Family Portal</option>
                          <option value="interpreter_line">Interpreter Line</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary">Urgency</label>
                        <select
                          value={escUrgency}
                          onChange={(e) => setEscUrgency(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="condition_help_stat">Condition Help (STAT)</option>
                          <option value="urgent">Urgent (Bedside RN)</option>
                          <option value="routine">Routine</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-healthcare-text-secondary">Concern Category</label>
                      <select
                        value={escCategory}
                        onChange={(e) => setEscCategory(e.target.value)}
                        className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                      >
                        <option value="clinical_worsening">Clinical Worsening / New Confusion</option>
                        <option value="unmanaged_pain">Unmanaged Pain / Distress</option>
                        <option value="medication_question">Medication Question / Discrepancy</option>
                        <option value="communication_breakdown">Communication / Care Plan Breakdown</option>
                        <option value="discharge_confusion">Discharge Readiness Confusion</option>
                        <option value="safety_hazard">Bedside Safety Hazard</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-healthcare-text-secondary">
                        Patient / Family Concern
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={escSummary}
                        onChange={(e) => setEscSummary(e.target.value)}
                        placeholder="Summarize concern for immediate bedside & HRO huddle response..."
                        className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs text-healthcare-text-secondary">
                      <input
                        type="checkbox"
                        checked={teachBackGap}
                        onChange={(e) => setTeachBackGap(e.target.checked)}
                      />
                      Includes teach-back / discharge understanding gap
                    </label>
                    <button
                      type="submit"
                      disabled={createEscalationMutation.isPending}
                      className="w-full rounded-md bg-healthcare-critical px-3 py-2 text-xs font-medium text-white hover:opacity-90"
                    >
                      {createEscalationMutation.isPending ? 'Dispatching...' : 'Dispatch & Bridge to HRO Huddle'}
                    </button>
                  </form>
                </Surface>
              )}

              <Surface className={`p-4 ${canManageSafety ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                <h2 className="mb-3 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  Nightingale Condition-Help &amp; Family Escalations ({data.familyEscalations.length})
                </h2>
                <div className="space-y-3">
                  {data.familyEscalations.map((esc) => (
                    <div
                      key={esc.id}
                      className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${
                              esc.urgency === 'condition_help_stat'
                                ? 'bg-healthcare-critical/15 text-healthcare-critical'
                                : 'bg-healthcare-warning/15 text-healthcare-warning'
                            }`}
                          >
                            {esc.urgency.replace(/_/g, ' ')}
                          </span>
                          <span className="font-medium">{esc.unitName}</span>
                          <span className="text-healthcare-text-secondary">
                            via {esc.sourceChannel.replace(/_/g, ' ')}
                          </span>
                          {esc.hroTargetTier && (
                            <span className="rounded border border-healthcare-primary/40 px-1.5 py-0.5 text-xs text-healthcare-primary">
                              Bridged → HRO Tier {esc.hroTargetTier}
                            </span>
                          )}
                        </div>
                        <span className="capitalize text-healthcare-text-secondary">
                          {esc.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {esc.summary}
                      </p>
                      {esc.resolutionNote && (
                        <p className="mt-1 text-xs text-healthcare-success">
                          <strong>Resolution:</strong> {esc.resolutionNote}
                        </p>
                      )}
                      {canManageSafety && esc.status !== 'resolved' && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {esc.status === 'open' && (
                            <button
                              type="button"
                              onClick={() =>
                                transitionEscalationMutation.mutate({ id: esc.id, status: 'acknowledged' })
                              }
                              className="rounded border border-healthcare-primary/50 px-2 py-1 text-xs text-healthcare-primary"
                            >
                              Acknowledge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              transitionEscalationMutation.mutate({
                                id: esc.id,
                                status: 'resolved',
                                resolution_note: 'Bedside safety huddle completed with patient/family and care plan verified.',
                              })
                            }
                            className="rounded bg-healthcare-success px-2.5 py-1 text-xs font-medium text-white"
                          >
                            Resolve &amp; Close HRO Loop
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Surface>
            </div>
          )}
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
