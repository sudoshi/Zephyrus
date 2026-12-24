import { useState, type FormEvent } from 'react';
import { Head } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldAlert, Users } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface HandoffItem {
  handoffUuid: string;
  patientRef: string;
  handoffType: string;
  fromUnit: string | null;
  toUnit: string | null;
  illnessSeverity: 'stable' | 'watcher' | 'unstable';
  patientSummary: string;
  actionList: string[];
  situationalAwareness: string;
  synthesisByReceiver: string | null;
  status: 'draft' | 'sent' | 'acknowledged';
  senderName: string | null;
  receiverName: string | null;
  sentAt: string | null;
  acknowledgedAt: string | null;
}

interface HuddleItem {
  huddleUuid: string;
  huddleId: number;
  tier: number;
  unitAbbreviation: string | null;
  serviceLine: string | null;
  shift: string;
  huddleDate: string | null;
  status: 'open' | 'completed';
  facilitatorName: string | null;
  lookback24hSummary: string | null;
  lookahead24hRisks: string | null;
  staffingSafetyStatus: 'green' | 'amber' | 'red';
  equipmentStatus: 'green' | 'amber' | 'red';
  safetyEventsCount: number;
  goodCatchesCount: number;
}

interface EscalationItem {
  escalationUuid: string;
  sourceTier: number;
  targetTier: number;
  unitAbbreviation: string | null;
  category: string;
  severity: 'watch' | 'warning' | 'critical';
  title: string;
  description: string | null;
  ownerName: string | null;
  status: 'open' | 'in_progress' | 'resolved' | 'closed_loop_verified';
  resolutionNote: string | null;
  frontlineFeedbackSentAt: string | null;
}

interface WorkspacePayload {
  generatedAtIso: string;
  selectedUnitId: number | null;
  units: { unitId: number; name: string; abbreviation: string }[];
  summary: {
    pendingHandoffs: number;
    unstableOrWatcherHandoffs: number;
    acknowledgedToday: number;
    openEscalations: number;
    awaitingFrontlineFeedback: number;
    goodCatches: number;
    tiersActiveToday: number;
  };
  handoffs: HandoffItem[];
  huddles: HuddleItem[];
  escalations: EscalationItem[];
}

interface Props {
  initialWorkspace: WorkspacePayload;
  canManageSafety: boolean;
}

const TIER_LABELS: Record<number, string> = {
  1: 'Tier 1 — Unit Frontline',
  2: 'Tier 2 — Service Line',
  3: 'Tier 3 — House Operations',
  4: 'Tier 4 — Executive Safety',
};

const SEVERITY_BADGE: Record<'stable' | 'watcher' | 'unstable', string> = {
  stable: 'border-healthcare-success/40 text-healthcare-success dark:border-healthcare-success-dark/40 dark:text-healthcare-success-dark',
  watcher: 'border-healthcare-warning/40 text-healthcare-warning dark:border-healthcare-warning-dark/40 dark:text-healthcare-warning-dark',
  unstable: 'border-healthcare-critical/50 text-healthcare-critical dark:border-healthcare-critical-dark/50 dark:text-healthcare-critical-dark',
};

export default function HandoffsAndHuddles({ initialWorkspace, canManageSafety }: Props) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'ipass' | 'hro'>('ipass');
  const [unitId, setUnitId] = useState<string>(initialWorkspace.selectedUnitId ? String(initialWorkspace.selectedUnitId) : '');

  // I-PASS composer state
  const [patientRef, setPatientRef] = useState('');
  const [handoffType, setHandoffType] = useState('shift_change');
  const [illnessSeverity, setIllnessSeverity] = useState<'stable' | 'watcher' | 'unstable'>('watcher');
  const [patientSummary, setPatientSummary] = useState('');
  const [actionItem, setActionItem] = useState('');
  const [situationalAwareness, setSituationalAwareness] = useState('');
  const [synthesisDrafts, setSynthesisDrafts] = useState<Record<string, string>>({});

  // HRO escalation composer state
  const [escTitle, setEscTitle] = useState('');
  const [escCategory, setEscCategory] = useState('patient_safety');
  const [escSeverity, setEscSeverity] = useState<'watch' | 'warning' | 'critical'>('warning');
  const [escSourceTier, setEscSourceTier] = useState(1);

  const { data: workspace = initialWorkspace } = useQuery<WorkspacePayload>({
    queryKey: ['safety', 'handoffs-huddles', unitId],
    queryFn: async () => {
      const res = await axios.get('/api/safety/handoffs-huddles', {
        params: unitId ? { unit_id: unitId } : undefined,
      });
      return res.data.data;
    },
    initialData: unitId === '' ? initialWorkspace : undefined,
    refetchInterval: 30_000,
  });

  const createHandoffMutation = useMutation({
    mutationFn: async () => {
      await axios.post('/api/safety/handoffs', {
        patient_ref: patientRef.trim(),
        from_unit_id: unitId ? Number(unitId) : null,
        handoff_type: handoffType,
        illness_severity: illnessSeverity,
        patient_summary: patientSummary.trim(),
        action_list: actionItem.trim() ? actionItem.split('\n').map((s) => s.trim()).filter(Boolean) : [],
        situational_awareness: situationalAwareness.trim(),
      });
    },
    onSuccess: () => {
      setPatientRef('');
      setPatientSummary('');
      setActionItem('');
      setSituationalAwareness('');
      void qc.invalidateQueries({ queryKey: ['safety', 'handoffs-huddles'] });
    },
  });

  const ackHandoffMutation = useMutation({
    mutationFn: async ({ uuid, synthesis }: { uuid: string; synthesis: string }) => {
      await axios.post(`/api/safety/handoffs/${uuid}/acknowledge`, { synthesis_by_receiver: synthesis });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'handoffs-huddles'] });
    },
  });

  const createEscalationMutation = useMutation({
    mutationFn: async () => {
      await axios.post('/api/safety/hro-escalations', {
        title: escTitle.trim(),
        category: escCategory,
        severity: escSeverity,
        source_tier: escSourceTier,
        target_tier: Math.min(4, escSourceTier + 1),
        unit_id: unitId ? Number(unitId) : null,
      });
    },
    onSuccess: () => {
      setEscTitle('');
      void qc.invalidateQueries({ queryKey: ['safety', 'handoffs-huddles'] });
    },
  });

  const verifyFeedbackMutation = useMutation({
    mutationFn: async (uuid: string) => {
      await axios.post(`/api/safety/hro-escalations/${uuid}/verify-feedback`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['safety', 'handoffs-huddles'] });
    },
  });

  function submitHandoff(e: FormEvent) {
    e.preventDefault();
    if (!patientRef.trim() || !patientSummary.trim() || !situationalAwareness.trim()) return;
    createHandoffMutation.mutate();
  }

  function submitEscalation(e: FormEvent) {
    e.preventDefault();
    if (!escTitle.trim()) return;
    createEscalationMutation.mutate();
  }

  return (
    <AuthenticatedLayout>
      <Head title="I-PASS Handoffs & HRO Safety Huddles" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                I-PASS Clinical Handoffs &amp; Tiered HRO Safety Huddles
              </h1>
              <p className="mt-1 text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Standardized I-PASS transfer communication with receiver synthesis read-back, paired with Tier 1–4 HRO daily safety huddles and closed-loop frontline feedback.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-sm text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
              >
                <option value="">All units</option>
                {workspace.units.map((u) => (
                  <option key={u.unitId} value={String(u.unitId)}>{u.abbreviation} — {u.name}</option>
                ))}
              </select>
              <div className="inline-flex rounded-md border border-healthcare-border p-0.5 dark:border-healthcare-border-dark">
                <button
                  type="button"
                  onClick={() => setTab('ipass')}
                  className={`rounded px-3 py-1 text-xs font-medium ${tab === 'ipass' ? 'bg-healthcare-primary text-white' : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'}`}
                >
                  I-PASS Handoffs ({workspace.summary.pendingHandoffs})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('hro')}
                  className={`rounded px-3 py-1 text-xs font-medium ${tab === 'hro' ? 'bg-healthcare-primary text-white' : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'}`}
                >
                  Tier 1–4 HRO Huddles ({workspace.summary.openEscalations})
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Pending Read-Backs</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{workspace.summary.pendingHandoffs}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Unstable / Watcher</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${workspace.summary.unstableOrWatcherHandoffs > 0 ? 'text-healthcare-critical dark:text-healthcare-critical-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{workspace.summary.unstableOrWatcherHandoffs}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Handoffs Synthesized</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-success dark:text-healthcare-success-dark">{workspace.summary.acknowledgedToday}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Open HRO Escalations</p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums ${workspace.summary.openEscalations > 0 ? 'text-healthcare-warning dark:text-healthcare-warning-dark' : 'text-healthcare-text-primary dark:text-healthcare-text-primary-dark'}`}>{workspace.summary.openEscalations}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Awaiting Loop Closure</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{workspace.summary.awaitingFrontlineFeedback}</p>
            </Surface>
            <Surface className="p-3">
              <p className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Good Catches Logged</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-info dark:text-healthcare-info-dark">{workspace.summary.goodCatches}</p>
            </Surface>
          </div>

          {tab === 'ipass' ? (
            <div className="space-y-4">
              {canManageSafety ? (
                <Surface className="p-4">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <ClipboardCheck className="size-4" aria-hidden="true" /> Initiate Structured I-PASS Handoff
                  </h2>
                  <form onSubmit={submitHandoff} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <input
                      value={patientRef}
                      onChange={(e) => setPatientRef(e.target.value)}
                      placeholder="Patient Ref (e.g. ENC-4021)"
                      required
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    />
                    <select
                      value={handoffType}
                      onChange={(e) => setHandoffType(e.target.value)}
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    >
                      <option value="shift_change">Shift-to-Shift Nursing Handoff</option>
                      <option value="ed_to_inpatient">ED → Inpatient Unit</option>
                      <option value="or_pacu_to_unit">OR / PACU → Unit</option>
                      <option value="inter_unit_transfer">Inter-Unit Transfer</option>
                      <option value="rapid_response">Rapid Response Escalation</option>
                    </select>
                    <select
                      value={illnessSeverity}
                      onChange={(e) => setIllnessSeverity(e.target.value as 'stable' | 'watcher' | 'unstable')}
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    >
                      <option value="stable">I — Stable</option>
                      <option value="watcher">I — Watcher (high vigilance)</option>
                      <option value="unstable">I — Unstable (acute risk)</option>
                    </select>
                    <textarea
                      value={patientSummary}
                      onChange={(e) => setPatientSummary(e.target.value)}
                      placeholder="P — Patient summary (diagnosis, hospital course, current clinical state)"
                      rows={2}
                      required
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm md:col-span-3 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    />
                    <textarea
                      value={actionItem}
                      onChange={(e) => setActionItem(e.target.value)}
                      placeholder="A — Action list (one task per line: pending labs, abx times, consults)"
                      rows={2}
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm md:col-span-1 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    />
                    <textarea
                      value={situationalAwareness}
                      onChange={(e) => setSituationalAwareness(e.target.value)}
                      placeholder="S — Situational awareness & contingency ('If SpO2 < 92%, notify MD and obtain ABG')"
                      rows={2}
                      required
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm md:col-span-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    />
                    <div className="md:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        disabled={createHandoffMutation.isPending}
                        className="rounded-md bg-healthcare-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                      >
                        {createHandoffMutation.isPending ? 'Sending…' : 'Send I-PASS Handoff'}
                      </button>
                    </div>
                  </form>
                </Surface>
              ) : null}

              <div className="space-y-3">
                {workspace.handoffs.map((h) => (
                  <Surface key={h.handoffUuid} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-healthcare-border pb-2 dark:border-healthcare-border-dark">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {h.patientRef}
                        </span>
                        <span className={`rounded border px-2 py-0.5 text-xs font-medium uppercase ${SEVERITY_BADGE[h.illnessSeverity]}`}>
                          {h.illnessSeverity}
                        </span>
                        <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {h.handoffType.replaceAll('_', ' ')} {h.fromUnit ? `· ${h.fromUnit}` : ''}{h.toUnit ? ` → ${h.toUnit}` : ''}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        {h.status === 'acknowledged' ? `Synthesized by ${h.receiverName ?? 'Clinician'}` : `Awaiting receiver synthesis · from ${h.senderName ?? 'Clinician'}`}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                      <div>
                        <p className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">P — Patient Summary</p>
                        <p className="mt-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{h.patientSummary}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">A — Action List</p>
                        <ul className="mt-1 space-y-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {h.actionList.length > 0 ? h.actionList.map((a, idx) => <li key={idx}>• {a}</li>) : <li>No open tasks listed</li>}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">S — Situational Awareness &amp; Contingencies</p>
                        <p className="mt-1 text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">{h.situationalAwareness}</p>
                      </div>
                    </div>
                    {h.status === 'acknowledged' ? (
                      <div className="mt-3 rounded border border-healthcare-success/30 bg-healthcare-background p-2.5 text-xs dark:border-healthcare-success-dark/30 dark:bg-healthcare-background-dark">
                        <span className="font-semibold text-healthcare-success dark:text-healthcare-success-dark">S — Synthesis Read-Back: </span>
                        <span className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{h.synthesisByReceiver}</span>
                      </div>
                    ) : canManageSafety ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          value={synthesisDrafts[h.handoffUuid] ?? ''}
                          onChange={(e) => setSynthesisDrafts((prev) => ({ ...prev, [h.handoffUuid]: e.target.value }))}
                          placeholder="S — Receiver synthesis read-back (confirm key risks & actions)…"
                          className="flex-1 rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                        />
                        <button
                          type="button"
                          disabled={ackHandoffMutation.isPending || !(synthesisDrafts[h.handoffUuid] ?? '').trim()}
                          onClick={() => ackHandoffMutation.mutate({ uuid: h.handoffUuid, synthesis: synthesisDrafts[h.handoffUuid] ?? '' })}
                          className="rounded-md bg-healthcare-primary px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Confirm Synthesis
                        </button>
                      </div>
                    ) : null}
                  </Surface>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {canManageSafety ? (
                <Surface className="p-4">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <Users className="size-4" aria-hidden="true" /> Log HRO Tiered Safety Escalation or Good Catch
                  </h2>
                  <form onSubmit={submitEscalation} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5">
                    <input
                      value={escTitle}
                      onChange={(e) => setEscTitle(e.target.value)}
                      placeholder="Safety issue, barrier, or near-miss Good Catch…"
                      required
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-3 py-1.5 text-sm md:col-span-2 dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    />
                    <select
                      value={escCategory}
                      onChange={(e) => setEscCategory(e.target.value)}
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    >
                      <option value="patient_safety">Patient Safety</option>
                      <option value="good_catch">Good Catch (Near-Miss)</option>
                      <option value="staffing">Safe Staffing / Skill Mix</option>
                      <option value="medication">Medication Safety</option>
                      <option value="infection_control">Infection Control</option>
                      <option value="equipment">Equipment / Telemetry</option>
                      <option value="flow">Patient Flow / Boarding</option>
                    </select>
                    <select
                      value={String(escSourceTier)}
                      onChange={(e) => setEscSourceTier(Number(e.target.value))}
                      className="rounded-md border border-healthcare-border bg-healthcare-background px-2.5 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                    >
                      <option value="1">From Tier 1 → Tier 2</option>
                      <option value="2">From Tier 2 → Tier 3</option>
                      <option value="3">From Tier 3 → Tier 4</option>
                    </select>
                    <div className="flex gap-2">
                      <select
                        value={escSeverity}
                        onChange={(e) => setEscSeverity(e.target.value as 'watch' | 'warning' | 'critical')}
                        className="rounded-md border border-healthcare-border bg-healthcare-background px-2 py-1.5 text-sm dark:border-healthcare-border-dark dark:bg-healthcare-background-dark"
                      >
                        <option value="watch">Watch</option>
                        <option value="warning">Warning</option>
                        <option value="critical">Critical</option>
                      </select>
                      <button
                        type="submit"
                        disabled={createEscalationMutation.isPending}
                        className="rounded-md bg-healthcare-primary px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                      >
                        Escalate
                      </button>
                    </div>
                  </form>
                </Surface>
              ) : null}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Surface className="p-4">
                  <h2 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    Active Tier 1–4 Escalations &amp; Good Catches
                  </h2>
                  <ul className="mt-3 divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                    {workspace.escalations.map((e) => (
                      <li key={e.escalationUuid} className="py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            {e.severity === 'critical' ? (
                              <ShieldAlert className="mt-0.5 size-4 text-healthcare-critical dark:text-healthcare-critical-dark" aria-hidden="true" />
                            ) : e.status === 'closed_loop_verified' ? (
                              <CheckCircle2 className="mt-0.5 size-4 text-healthcare-success dark:text-healthcare-success-dark" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="mt-0.5 size-4 text-healthcare-warning dark:text-healthcare-warning-dark" aria-hidden="true" />
                            )}
                            <div>
                              <p className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{e.title}</p>
                              <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                                Tier {e.sourceTier} → Tier {e.targetTier} · {e.category.replaceAll('_', ' ')} · Status: {e.status.replaceAll('_', ' ')}
                              </p>
                            </div>
                          </div>
                          {canManageSafety && e.status !== 'closed_loop_verified' ? (
                            <button
                              type="button"
                              disabled={verifyFeedbackMutation.isPending}
                              onClick={() => verifyFeedbackMutation.mutate(e.escalationUuid)}
                              className="rounded-md border border-healthcare-border px-2 py-1 text-xs font-medium text-healthcare-text-primary hover:bg-healthcare-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark dark:hover:bg-healthcare-hover-dark"
                            >
                              Verify Frontline Loop
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Surface>

                <Surface className="p-4">
                  <h2 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    Recent Tiered Daily Safety Huddles
                  </h2>
                  <ul className="mt-3 divide-y divide-healthcare-border dark:divide-healthcare-border-dark">
                    {workspace.huddles.map((hd) => (
                      <li key={hd.huddleUuid} className="py-3">
                        <p className="text-sm font-medium text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {TIER_LABELS[hd.tier] ?? `Tier ${hd.tier}`} {hd.unitAbbreviation ? `· ${hd.unitAbbreviation}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          {hd.huddleDate} ({hd.shift}) · Staffing: {hd.staffingSafetyStatus} · Equipment: {hd.equipmentStatus} · Good catches: {hd.goodCatchesCount}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Surface>
              </div>
            </div>
          )}
        </div>
      </PageContentLayout>
    </AuthenticatedLayout>
  );
}
