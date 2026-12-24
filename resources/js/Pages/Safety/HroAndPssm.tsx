import { useState, type FormEvent } from 'react';
import { Head, Link } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  HeartHandshake,
  PlusCircle,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PageContentLayout from '@/Components/Common/PageContentLayout';
import { Surface } from '@/Components/ui/Surface';

interface PssmCheck {
  id: string;
  label: string;
  met: boolean;
  telemetryKey: string | null;
  telemetryLabel: string | null;
  telemetryValue: string | null;
}

interface PssmDomain {
  id: number;
  reportingYear: number;
  domainNumber: number;
  domainCode: string;
  domainTitle: string;
  executiveOwner: string | null;
  evidenceNotes: string | null;
  attestationStatus: 'not_started' | 'in_progress' | 'ready_for_nhsn' | 'attested';
  attestedAt: string | null;
  metCount: number;
  totalCount: number;
  allMet: boolean;
  checks: PssmCheck[];
}

interface HroEventItem {
  id: number;
  eventCode: string;
  unitId: number | null;
  unitName: string;
  encounterId: number | null;
  eventType: string;
  harmLevel: string;
  category: string;
  summary: string;
  immediateAction: string | null;
  reportedByRole: string | null;
  anonymous: boolean;
  status: string;
  candorActivated: boolean;
  candorStatus: string;
  rcaSummary: string | null;
  linkedPdsaCycleId: number | null;
  linkedPdsaTitle: string | null;
  linkedPdsaHref: string | null;
  feedbackToReporter: string | null;
  feedbackSentAt: string | null;
  reportedAt: string | null;
}

interface WorkspaceData {
  generatedAt: string;
  reportingYear: number;
  summary: {
    totalEvents: number;
    goodCatches30d: number;
    openRcaCount: number;
    pdsaLinkedCount: number;
    candorActiveCount: number;
    closedLoopFeedbackPct: number;
    pssmDomainsReady: number;
    pssmDomainsAttested: number;
    pssmTotalDomains: number;
  };
  pssmDomains: PssmDomain[];
  events: HroEventItem[];
  units: { id: number; name: string; code: string | null }[];
}

interface Props {
  initialWorkspace: WorkspaceData;
  canManageSafety: boolean;
}

export default function HroAndPssm({ initialWorkspace, canManageSafety }: Props) {
  const queryClient = useQueryClient();
  const [unitFilter, setUnitFilter] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'ledger' | 'pssm'>('ledger');
  const [summary, setSummary] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [eventType, setEventType] = useState('good_catch');
  const [harmLevel, setHarmLevel] = useState('B_near_miss_no_reach');
  const [category, setCategory] = useState('medication');
  const [eventUnitId, setEventUnitId] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [candorActivated, setCandorActivated] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const { data } = useQuery<WorkspaceData>({
    queryKey: ['safety-hro-pssm', unitFilter],
    queryFn: async () => {
      const res = await axios.get('/api/safety/hro-pssm', {
        params: unitFilter ? { unit_id: unitFilter } : undefined,
      });
      return res.data.data;
    },
    initialData: initialWorkspace,
  });

  const createEventMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post('/api/safety/hro-events', {
        unit_id: eventUnitId ? Number(eventUnitId) : null,
        event_type: eventType,
        harm_level: harmLevel,
        category,
        summary,
        immediate_action: immediateAction || null,
        anonymous,
        candor_activated: candorActivated,
      });
      return res.data.data;
    },
    onSuccess: (created: HroEventItem) => {
      setSummary('');
      setImmediateAction('');
      setCandorActivated(false);
      setFeedbackBanner(`Logged ${created.eventCode} into the HRO Learning Ledger.`);
      queryClient.invalidateQueries({ queryKey: ['safety-hro-pssm'] });
    },
  });

  const promotePdsaMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const res = await axios.post(`/api/safety/hro-events/${eventId}/promote-pdsa`, {});
      return res.data.data;
    },
    onSuccess: (result) => {
      setFeedbackBanner(`Created PDSA Cycle #${result.pdsaCycle.id} and sent closed-loop feedback to reporter.`);
      queryClient.invalidateQueries({ queryKey: ['safety-hro-pssm'] });
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: async (payload: { id: number; body: Record<string, unknown> }) => {
      await axios.patch(`/api/safety/hro-events/${payload.id}`, payload.body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-hro-pssm'] });
    },
  });

  const togglePssmCheckMutation = useMutation({
    mutationFn: async (payload: { domain: PssmDomain; checkId: string; met: boolean }) => {
      const nextChecks = payload.domain.checks.map((c) => ({
        id: c.id,
        met: c.id === payload.checkId ? payload.met : c.met,
      }));
      await axios.patch(`/api/safety/pssm-domains/${payload.domain.id}`, {
        checks: nextChecks,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-hro-pssm'] });
    },
  });

  const attestDomainMutation = useMutation({
    mutationFn: async (domain: PssmDomain) => {
      await axios.patch(`/api/safety/pssm-domains/${domain.id}`, {
        attestation_status: 'attested',
      });
    },
    onSuccess: () => {
      setFeedbackBanner('Domain attested for CMS PSSM NHSN reporting.');
      queryClient.invalidateQueries({ queryKey: ['safety-hro-pssm'] });
    },
  });

  const handleSubmitEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    createEventMutation.mutate();
  };

  return (
    <AuthenticatedLayout>
      <Head title="HRO Safety Ledger & CMS PSSM" />
      <PageContentLayout title={null} subtitle={null} headerContent={null}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                HRO Good Catch Ledger &amp; CMS PSSM Readiness
              </h1>
              <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                Non-punitive safety reporting, CANDOR disclosure tracking, direct PDSA cycle promotion, and live 5-domain CMS PSSM attestation evidence.
              </p>
            </div>
            <div className="flex items-center gap-2">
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
              <div className="inline-flex rounded-md border border-healthcare-border bg-healthcare-surface p-0.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
                <button
                  type="button"
                  onClick={() => setActiveTab('ledger')}
                  className={`rounded px-3 py-1 text-xs font-medium ${
                    activeTab === 'ledger'
                      ? 'bg-healthcare-primary text-white'
                      : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                  }`}
                >
                  Safety Events &amp; Good Catches
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pssm')}
                  className={`rounded px-3 py-1 text-xs font-medium ${
                    activeTab === 'pssm'
                      ? 'bg-healthcare-primary text-white'
                      : 'text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark'
                  }`}
                >
                  CMS PSSM 5-Domain Scorecard ({data.reportingYear})
                </button>
              </div>
            </div>
          </div>

          {feedbackBanner && (
            <div className="flex items-center justify-between rounded-md border border-healthcare-success/40 bg-healthcare-success/10 px-3 py-2 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-healthcare-success" />
                {feedbackBanner}
              </span>
              <button type="button" onClick={() => setFeedbackBanner(null)} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Sparkles className="h-4 w-4 text-healthcare-primary" />
                Good Catches (30d)
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {data.summary.goodCatches30d}
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <ClipboardCheck className="h-4 w-4 text-healthcare-info" />
                Linked to PDSA
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {data.summary.pdsaLinkedCount}
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <HeartHandshake className="h-4 w-4 text-healthcare-warning" />
                Active CANDOR
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {data.summary.candorActiveCount}
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <ShieldAlert className="h-4 w-4 text-healthcare-success" />
                Reporter Feedback Loop
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {data.summary.closedLoopFeedbackPct}%
              </div>
            </Surface>
            <Surface className="p-3">
              <div className="flex items-center gap-2 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                <Award className="h-4 w-4 text-healthcare-primary" />
                CMS PSSM Ready
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                {data.summary.pssmDomainsReady} / {data.summary.pssmTotalDomains}
              </div>
            </Surface>
          </div>

          {activeTab === 'ledger' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {canManageSafety && (
                <Surface className="p-4 lg:col-span-1">
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                    <PlusCircle className="h-4 w-4 text-healthcare-primary" />
                    Log Good Catch / Safety Event
                  </h2>
                  <form onSubmit={handleSubmitEvent} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Event Type
                        </label>
                        <select
                          value={eventType}
                          onChange={(e) => setEventType(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="good_catch">Good Catch</option>
                          <option value="near_miss">Near Miss</option>
                          <option value="high_alert_med">High-Alert Med</option>
                          <option value="precursor_safety">Precursor Safety Event</option>
                          <option value="serious_safety">Serious Safety Event</option>
                          <option value="condition_help">Condition Help</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Category
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="medication">Medication</option>
                          <option value="fall">Fall Risk / Event</option>
                          <option value="hai">HAI / Infection Control</option>
                          <option value="handoff">Handoff Communication</option>
                          <option value="deterioration">Deterioration / Sepsis</option>
                          <option value="behavioral_ligature">Behavioral / Ligature</option>
                          <option value="equity_barrier">Equity / Language Barrier</option>
                          <option value="equipment">Equipment / Supply</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          NCC MERP Harm Level
                        </label>
                        <select
                          value={harmLevel}
                          onChange={(e) => setHarmLevel(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="A_unsafe_condition">A — Unsafe Condition</option>
                          <option value="B_near_miss_no_reach">B — Near Miss (No Reach)</option>
                          <option value="C_reached_no_harm">C — Reached, No Harm</option>
                          <option value="D_monitoring_required">D — Monitoring Required</option>
                          <option value="E_temporary_harm">E — Temporary Harm</option>
                          <option value="F_prolonged_hospitalization">F — Prolonged LOS</option>
                          <option value="G_permanent_harm">G — Permanent Harm</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                          Unit
                        </label>
                        <select
                          value={eventUnitId}
                          onChange={(e) => setEventUnitId(e.target.value)}
                          className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                        >
                          <option value="">House-Wide</option>
                          {data.units.map((u) => (
                            <option key={u.id} value={String(u.id)}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        What happened / What was caught?
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="Describe the unsafe condition or Good Catch without patient names..."
                        className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Immediate Bedside Containment
                      </label>
                      <input
                        type="text"
                        value={immediateAction}
                        onChange={(e) => setImmediateAction(e.target.value)}
                        placeholder="e.g., Held heparin infusion, pharmacist verified weight-based dose"
                        className="w-full rounded border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
                      />
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
                        Report anonymously
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={candorActivated}
                          onChange={(e) => setCandorActivated(e.target.checked)}
                        />
                        Activate CANDOR
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={createEventMutation.isPending}
                      className="w-full rounded-md bg-healthcare-primary px-3 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {createEventMutation.isPending ? 'Recording...' : 'Submit to HRO Learning Ledger'}
                    </button>
                  </form>
                </Surface>
              )}

              <Surface className={`p-4 ${canManageSafety ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                <h2 className="mb-3 text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  Active Safety Events, Near-Misses &amp; Learning Loop ({data.events.length})
                </h2>
                {data.events.length === 0 ? (
                  <p className="text-sm text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                    No safety events logged for this filter yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-md border border-healthcare-border p-3 dark:border-healthcare-border-dark"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-healthcare-primary">
                              {ev.eventCode}
                            </span>
                            <span className="rounded bg-healthcare-surface-hover px-1.5 py-0.5 text-xs font-medium uppercase dark:bg-healthcare-surface-hover-dark">
                              {ev.eventType.replace(/_/g, ' ')}
                            </span>
                            <span className="rounded border border-healthcare-border px-1.5 py-0.5 text-xs dark:border-healthcare-border-dark">
                              {ev.unitName}
                            </span>
                            <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                              {ev.harmLevel.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <span className="text-xs font-medium capitalize text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            {ev.status.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          {ev.summary}
                        </p>
                        {ev.immediateAction && (
                          <p className="mt-1 text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                            <strong>Containment:</strong> {ev.immediateAction}
                          </p>
                        )}
                        {ev.feedbackToReporter && (
                          <p className="mt-1 text-xs text-healthcare-success">
                            <strong>Closed-loop feedback:</strong> {ev.feedbackToReporter}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {ev.linkedPdsaHref ? (
                            <Link
                              href={ev.linkedPdsaHref}
                              className="inline-flex items-center gap-1 rounded border border-healthcare-primary/40 px-2 py-1 text-xs font-medium text-healthcare-primary"
                            >
                              PDSA #{ev.linkedPdsaCycleId}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          ) : (
                            canManageSafety && (
                              <button
                                type="button"
                                onClick={() => promotePdsaMutation.mutate(ev.id)}
                                disabled={promotePdsaMutation.isPending}
                                className="rounded bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                              >
                                Promote to PDSA Cycle
                              </button>
                            )
                          )}
                          {canManageSafety && ev.status !== 'rca_active' && ev.status !== 'closed' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateEventMutation.mutate({
                                  id: ev.id,
                                  body: { status: 'rca_active' },
                                })
                              }
                              className="rounded border border-healthcare-border px-2 py-1 text-xs dark:border-healthcare-border-dark"
                            >
                              Start RCA
                            </button>
                          )}
                          {canManageSafety && ev.candorActivated && ev.candorStatus !== 'resolution_complete' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateEventMutation.mutate({
                                  id: ev.id,
                                  body: { candor_status: 'resolution_complete' },
                                })
                              }
                              className="rounded border border-healthcare-warning/50 px-2 py-1 text-xs text-healthcare-warning"
                            >
                              Complete CANDOR ({ev.candorStatus.replace(/_/g, ' ')})
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>
            </div>
          ) : (
            <div className="space-y-3">
              {data.pssmDomains.map((domain) => (
                <Surface key={domain.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                        {domain.domainTitle}
                      </h2>
                      <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                        Executive Owner: {domain.executiveOwner ?? 'Unassigned'} · {domain.metCount}/{domain.totalCount} CMS statements verified
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          domain.attestationStatus === 'attested'
                            ? 'bg-healthcare-success/15 text-healthcare-success'
                            : domain.allMet
                              ? 'bg-healthcare-primary/15 text-healthcare-primary'
                              : 'bg-healthcare-warning/15 text-healthcare-warning'
                        }`}
                      >
                        {domain.attestationStatus.replace(/_/g, ' ')}
                      </span>
                      {canManageSafety && domain.allMet && domain.attestationStatus !== 'attested' && (
                        <button
                          type="button"
                          onClick={() => attestDomainMutation.mutate(domain)}
                          className="rounded bg-healthcare-primary px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Attest for NHSN
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {domain.checks.map((check) => (
                      <div
                        key={check.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-healthcare-border px-3 py-2 text-xs dark:border-healthcare-border-dark"
                      >
                        <label className="flex items-center gap-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                          <input
                            type="checkbox"
                            checked={check.met}
                            disabled={!canManageSafety}
                            onChange={(e) =>
                              togglePssmCheckMutation.mutate({
                                domain,
                                checkId: check.id,
                                met: e.target.checked,
                              })
                            }
                          />
                          <span>{check.label}</span>
                        </label>
                        {check.telemetryLabel && (
                          <span className="rounded bg-healthcare-surface-hover px-2 py-0.5 font-mono text-xs text-healthcare-text-secondary dark:bg-healthcare-surface-hover-dark dark:text-healthcare-text-secondary-dark">
                            Live telemetry: {check.telemetryLabel} = {check.telemetryValue}
                          </span>
                        )}
                      </div>
                    ))}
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
