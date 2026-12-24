<?php

namespace App\Services\Safety;

use App\Models\PdsaCycle;
use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Safety\HroSafetyHuddle;
use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Safety\PssmDomainAttestation;
use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Safety\SepsisBundle;
use App\Models\Unit;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * HRO Learning Health System & CMS Patient Safety Structural Measure (PSSM)
 * Readiness Service.
 *
 * Bridges frontline "Good Catch" / Safety Event intake directly into CANDOR
 * disclosure workflows, Root Cause Analysis (RCA), and real prod.pdsa_cycles,
 * while computing live CMS PSSM 5-domain NHSN attestation readiness from both
 * executive checklists and live Zephyrus clinical safety telemetry.
 */
class HroLearningAndPssmService
{
    /** @return list<array<string, mixed>> */
    public static function defaultDomains(): array
    {
        return [
            [
                'domain_number' => 1,
                'domain_code' => 'leadership_commitment',
                'domain_title' => 'Domain 1: Leadership Commitment to Eliminating Preventable Harm',
                'executive_owner' => 'Chief Medical Officer & Chief Nursing Officer',
                'statement_checks' => [
                    [
                        'id' => 'd1_board_safety_priority',
                        'label' => 'Governing board reviews patient safety & harm metrics quarterly with executive accountability',
                        'met' => true,
                        'telemetry_key' => 'tier3_4_huddles_14d',
                    ],
                    [
                        'id' => 'd1_c_suite_rounding',
                        'label' => 'Senior leaders participate in Tier 3–4 daily safety huddles and unit leadership safety walkrounds',
                        'met' => true,
                        'telemetry_key' => 'tier3_4_huddles_14d',
                    ],
                    [
                        'id' => 'd1_zero_harm_resources',
                        'label' => 'Dedicated staffing & clinical surveillance resources allocated for high-reliability zero-harm goals',
                        'met' => true,
                        'telemetry_key' => 'active_surveillance_profiles',
                    ],
                ],
            ],
            [
                'domain_number' => 2,
                'domain_code' => 'strategic_planning',
                'domain_title' => 'Domain 2: Strategic Planning & Organizational Policy',
                'executive_owner' => 'VP of Quality & Patient Safety',
                'statement_checks' => [
                    [
                        'id' => 'd2_written_safety_plan',
                        'label' => 'Annual hospital-wide safety plan includes quantitative targets for HAI, falls, HAPI, and SEP-1',
                        'met' => true,
                        'telemetry_key' => 'active_surveillance_profiles',
                    ],
                    [
                        'id' => 'd2_just_culture',
                        'label' => 'Just Culture & non-punitive safety reporting policy enacted across nursing, medicine, and ancillaries',
                        'met' => true,
                        'telemetry_key' => 'good_catch_count_30d',
                    ],
                    [
                        'id' => 'd2_deterioration_protocol',
                        'label' => 'Standardized NEWS2 early-warning & Rapid Response / SEP-1 escalation protocol enforced hospital-wide',
                        'met' => true,
                        'telemetry_key' => 'news2_monitored_events',
                    ],
                ],
            ],
            [
                'domain_number' => 3,
                'domain_code' => 'culture_learning_system',
                'domain_title' => 'Domain 3: Culture of Safety & Learning Health System',
                'executive_owner' => 'Director of Clinical Quality & HRO Operations',
                'statement_checks' => [
                    [
                        'id' => 'd3_good_catch_program',
                        'label' => 'Active near-miss / Good Catch reporting system with rapid triage and frontline recognition',
                        'met' => true,
                        'telemetry_key' => 'good_catch_count_30d',
                    ],
                    [
                        'id' => 'd3_closed_loop_pdsa',
                        'label' => 'Safety events & root-cause analyses convert into tracked PDSA improvement cycles with reporter feedback',
                        'met' => false,
                        'telemetry_key' => 'pdsa_linked_events',
                    ],
                    [
                        'id' => 'd3_sops_culture_pulse',
                        'label' => 'Annual AHRQ SOPS safety-culture survey conducted with unit-level action plans',
                        'met' => true,
                        'telemetry_key' => 'closed_loop_feedback_pct',
                    ],
                ],
            ],
            [
                'domain_number' => 4,
                'domain_code' => 'accountability_transparency',
                'domain_title' => 'Domain 4: Accountability & Transparency (CANDOR / PSO)',
                'executive_owner' => 'Chief Risk Officer & General Counsel',
                'statement_checks' => [
                    [
                        'id' => 'd4_candor_program',
                        'label' => 'Communication and Optimal Resolution (CANDOR) process active for serious safety events',
                        'met' => true,
                        'telemetry_key' => 'candor_tracked_events',
                    ],
                    [
                        'id' => 'd4_pso_reporting',
                        'label' => 'Patient Safety Organization (PSO) / NHSN safety event submission cadence verified',
                        'met' => true,
                        'telemetry_key' => 'escalation_closure_pct',
                    ],
                    [
                        'id' => 'd4_closed_loop_escalations',
                        'label' => 'Tiered HRO safety escalations receive documented closed-loop communication back to unit staff',
                        'met' => false,
                        'telemetry_key' => 'escalation_closure_pct',
                    ],
                ],
            ],
            [
                'domain_number' => 5,
                'domain_code' => 'patient_family_engagement',
                'domain_title' => 'Domain 5: Patient & Family Engagement in Safety',
                'executive_owner' => 'Chief Experience Officer & PFAC Chair',
                'statement_checks' => [
                    [
                        'id' => 'd5_condition_help',
                        'label' => 'Patient & family Condition-Help / Speak-Up escalation pathway wired directly to bedside response',
                        'met' => true,
                        'telemetry_key' => 'family_escalations_resolved',
                    ],
                    [
                        'id' => 'd5_teach_back_discharge',
                        'label' => 'Structured discharge teach-back & care-plan clarity tracked via Nightingale / bedside nursing',
                        'met' => true,
                        'telemetry_key' => 'teach_back_completion_pct',
                    ],
                    [
                        'id' => 'd5_pfac_governance',
                        'label' => 'Patient & Family Advisory Council (PFAC) represented on hospital patient safety committee',
                        'met' => true,
                        'telemetry_key' => 'family_escalations_resolved',
                    ],
                ],
            ],
        ];
    }

    /** @return array<string, mixed> */
    public function workspace(?int $unitId = null, ?int $reportingYear = null): array
    {
        $year = $reportingYear ?? (int) now()->year;
        $this->ensureDefaultDomains($year);

        $eventsQuery = HroSafetyEvent::query()
            ->with(['unit:unit_id,name,abbreviation', 'pdsaCycle:pdsa_cycle_id,title,status'])
            ->orderByDesc('reported_at');

        if ($unitId !== null) {
            $eventsQuery->where('unit_id', $unitId);
        }

        $events = $eventsQuery->limit(100)->get();

        $telemetry = $this->livePssmTelemetry();

        $domains = PssmDomainAttestation::query()
            ->where('reporting_year', $year)
            ->orderBy('domain_number')
            ->get()
            ->map(function (PssmDomainAttestation $d) use ($telemetry): array {
                $checks = is_array($d->statement_checks) ? $d->statement_checks : [];
                $enrichedChecks = array_map(function (array $check) use ($telemetry): array {
                    $key = $check['telemetry_key'] ?? null;

                    return [
                        'id' => (string) ($check['id'] ?? ''),
                        'label' => (string) ($check['label'] ?? ''),
                        'met' => (bool) ($check['met'] ?? false),
                        'telemetryKey' => $key,
                        'telemetryLabel' => $key !== null && isset($telemetry[$key]) ? $telemetry[$key]['label'] : null,
                        'telemetryValue' => $key !== null && isset($telemetry[$key]) ? $telemetry[$key]['display'] : null,
                    ];
                }, $checks);

                $total = count($enrichedChecks);
                $met = count(array_filter($enrichedChecks, fn (array $c): bool => $c['met']));
                $allMet = $total > 0 && $met === $total;

                return [
                    'id' => (int) $d->pssm_domain_attestation_id,
                    'reportingYear' => (int) $d->reporting_year,
                    'domainNumber' => (int) $d->domain_number,
                    'domainCode' => $d->domain_code,
                    'domainTitle' => $d->domain_title,
                    'executiveOwner' => $d->executive_owner,
                    'evidenceNotes' => $d->evidence_notes,
                    'attestationStatus' => $d->attestation_status,
                    'attestedAt' => $d->attested_at?->toIso8601String(),
                    'metCount' => $met,
                    'totalCount' => $total,
                    'allMet' => $allMet,
                    'checks' => $enrichedChecks,
                ];
            })
            ->values()
            ->all();

        $domainsAllMet = count(array_filter($domains, fn (array $d): bool => $d['allMet']));
        $domainsAttested = count(array_filter($domains, fn (array $d): bool => $d['attestationStatus'] === 'attested'));

        $goodCatches30d = $events->filter(fn (HroSafetyEvent $e): bool => in_array($e->event_type, ['good_catch', 'near_miss'], true)
            && $e->reported_at !== null
            && $e->reported_at->gte(now()->subDays(30)))->count();

        $openRca = $events->filter(fn (HroSafetyEvent $e): bool => $e->status === 'rca_active')->count();
        $pdsaLinked = $events->filter(fn (HroSafetyEvent $e): bool => $e->linked_pdsa_cycle_id !== null)->count();
        $candorActive = $events->filter(fn (HroSafetyEvent $e): bool => $e->candor_activated && $e->candor_status !== 'resolution_complete')->count();
        $feedbackGiven = $events->filter(fn (HroSafetyEvent $e): bool => $e->feedback_sent_at !== null)->count();
        $feedbackPct = $events->count() > 0 ? round(($feedbackGiven / $events->count()) * 100, 1) : 100.0;

        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation'])
            ->map(fn (Unit $u): array => [
                'id' => (int) $u->unit_id,
                'name' => $u->name,
                'code' => $u->abbreviation,
            ])
            ->values()
            ->all();

        return [
            'generatedAt' => now()->toIso8601String(),
            'reportingYear' => $year,
            'summary' => [
                'totalEvents' => $events->count(),
                'goodCatches30d' => $goodCatches30d,
                'openRcaCount' => $openRca,
                'pdsaLinkedCount' => $pdsaLinked,
                'candorActiveCount' => $candorActive,
                'closedLoopFeedbackPct' => $feedbackPct,
                'pssmDomainsReady' => $domainsAllMet,
                'pssmDomainsAttested' => $domainsAttested,
                'pssmTotalDomains' => 5,
            ],
            'pssmDomains' => $domains,
            'telemetry' => $telemetry,
            'events' => $events->map(fn (HroSafetyEvent $e): array => $this->serializeEvent($e))->values()->all(),
            'units' => $units,
        ];
    }

    /** @param array<string, mixed> $data */
    public function recordEvent(array $data, ?int $userId = null): array
    {
        $anonymous = (bool) ($data['anonymous'] ?? false);
        $event = HroSafetyEvent::query()->create([
            'event_code' => 'HRO-'.now()->format('Ymd').'-'.strtoupper(Str::random(5)),
            'unit_id' => $data['unit_id'] ?? null,
            'encounter_id' => $data['encounter_id'] ?? null,
            'event_type' => (string) ($data['event_type'] ?? 'good_catch'),
            'harm_level' => (string) ($data['harm_level'] ?? 'A_unsafe_condition'),
            'category' => (string) ($data['category'] ?? 'other'),
            'summary' => (string) $data['summary'],
            'immediate_action' => $data['immediate_action'] ?? null,
            'contributing_factors' => $data['contributing_factors'] ?? [],
            'reported_by_role' => $data['reported_by_role'] ?? 'bedside_nurse',
            'reported_by' => $anonymous ? null : $userId,
            'anonymous' => $anonymous,
            'status' => 'reported',
            'candor_activated' => (bool) ($data['candor_activated'] ?? false),
            'candor_status' => (bool) ($data['candor_activated'] ?? false) ? 'disclosure_pending' : 'not_applicable',
            'reported_at' => now(),
        ]);

        $event->load(['unit:unit_id,name,abbreviation', 'pdsaCycle:pdsa_cycle_id,title,status']);

        return $this->serializeEvent($event);
    }

    /** @param array<string, mixed> $data */
    public function updateEvent(HroSafetyEvent $event, array $data): array
    {
        $updates = [];

        foreach (['status', 'harm_level', 'candor_status', 'rca_summary', 'feedback_to_reporter'] as $field) {
            if (array_key_exists($field, $data)) {
                $updates[$field] = $data[$field];
            }
        }

        if (array_key_exists('candor_activated', $data)) {
            $updates['candor_activated'] = (bool) $data['candor_activated'];
            if ($updates['candor_activated'] && ($event->candor_status === 'not_applicable') && ! isset($updates['candor_status'])) {
                $updates['candor_status'] = 'disclosure_pending';
            }
        }

        if (! empty($data['feedback_to_reporter']) && $event->feedback_sent_at === null) {
            $updates['feedback_sent_at'] = now();
        }

        if (($updates['status'] ?? null) === 'closed' && $event->closed_at === null) {
            $updates['closed_at'] = now();
        }

        $event->update($updates);
        $event->load(['unit:unit_id,name,abbreviation', 'pdsaCycle:pdsa_cycle_id,title,status']);

        return $this->serializeEvent($event);
    }

    /**
     * Promote an HRO safety event or Good Catch directly into a governed PDSA
     * improvement cycle in prod.pdsa_cycles, closing the learning loop.
     *
     * @param  array<string, mixed>  $data
     */
    public function promoteToPdsa(HroSafetyEvent $event, array $data, ?string $ownerName = null): array
    {
        return DB::transaction(function () use ($event, $data, $ownerName): array {
            $cycle = PdsaCycle::query()->create([
                'title' => (string) ($data['title'] ?? 'HRO Safety PDSA: '.Str::limit($event->summary, 90)),
                'unit_id' => $event->unit_id,
                'status' => 'active',
                'owner' => (string) ($data['owner'] ?? $ownerName ?? 'HRO Patient Safety Lead'),
                'objective' => (string) ($data['objective'] ?? "Eliminate recurrence of {$event->category} safety event ({$event->event_code})."),
                'rationale' => (string) ($data['rationale'] ?? $event->rca_summary ?? $event->summary),
                'prediction' => (string) ($data['prediction'] ?? 'Standardized bedside reliability check will eliminate near-miss recurrence within 30 days.'),
                'started_at' => now(),
                'target_date' => now()->addDays(30)->toDateString(),
                'is_deleted' => false,
            ]);

            $event->update([
                'linked_pdsa_cycle_id' => $cycle->pdsa_cycle_id,
                'status' => 'pdsa_linked',
                'feedback_to_reporter' => $event->feedback_to_reporter
                    ?? "Promoted to active PDSA Cycle #{$cycle->pdsa_cycle_id}: {$cycle->title}",
                'feedback_sent_at' => $event->feedback_sent_at ?? now(),
            ]);

            $event->load(['unit:unit_id,name,abbreviation', 'pdsaCycle:pdsa_cycle_id,title,status']);

            return [
                'event' => $this->serializeEvent($event),
                'pdsaCycle' => [
                    'id' => (int) $cycle->pdsa_cycle_id,
                    'title' => $cycle->title,
                    'status' => $cycle->status,
                    'href' => "/improvement/pdsa/{$cycle->pdsa_cycle_id}",
                ],
            ];
        });
    }

    /** @param array<string, mixed> $data */
    public function updatePssmDomain(PssmDomainAttestation $domain, array $data, ?int $userId = null): array
    {
        $checks = is_array($domain->statement_checks) ? $domain->statement_checks : [];

        if (isset($data['checks']) && is_array($data['checks'])) {
            $metMap = [];
            foreach ($data['checks'] as $item) {
                if (isset($item['id'])) {
                    $metMap[(string) $item['id']] = (bool) ($item['met'] ?? false);
                }
            }
            $checks = array_map(function (array $check) use ($metMap): array {
                $id = (string) ($check['id'] ?? '');
                if (array_key_exists($id, $metMap)) {
                    $check['met'] = $metMap[$id];
                }

                return $check;
            }, $checks);
        }

        $allMet = count($checks) > 0 && count(array_filter($checks, fn (array $c): bool => (bool) ($c['met'] ?? false))) === count($checks);

        $status = (string) ($data['attestation_status'] ?? ($allMet ? 'ready_for_nhsn' : 'in_progress'));
        if ($status === 'attested' && ! $allMet) {
            // CMS PSSM is all-or-nothing per domain: cannot mark attested unless all statements are met.
            $status = 'in_progress';
        }

        $updates = [
            'statement_checks' => $checks,
            'attestation_status' => $status,
            'executive_owner' => $data['executive_owner'] ?? $domain->executive_owner,
            'evidence_notes' => $data['evidence_notes'] ?? $domain->evidence_notes,
        ];

        if ($status === 'attested') {
            $updates['attested_by'] = $userId;
            $updates['attested_at'] = now();
        }

        $domain->update($updates);

        return [
            'id' => (int) $domain->pssm_domain_attestation_id,
            'domainNumber' => (int) $domain->domain_number,
            'attestationStatus' => $domain->attestation_status,
            'allMet' => $allMet,
            'attestedAt' => $domain->attested_at?->toIso8601String(),
        ];
    }

    private function ensureDefaultDomains(int $year): void
    {
        foreach (self::defaultDomains() as $spec) {
            PssmDomainAttestation::query()->firstOrCreate(
                [
                    'reporting_year' => $year,
                    'domain_number' => $spec['domain_number'],
                ],
                [
                    'domain_code' => $spec['domain_code'],
                    'domain_title' => $spec['domain_title'],
                    'executive_owner' => $spec['executive_owner'],
                    'statement_checks' => $spec['statement_checks'],
                    'attestation_status' => 'in_progress',
                ]
            );
        }
    }

    /** @return array<string, array{label: string, value: int|float, display: string}> */
    private function livePssmTelemetry(): array
    {
        $tier34Huddles = HroSafetyHuddle::query()
            ->where('is_deleted', false)
            ->whereIn('tier', [3, 4])
            ->where('huddle_date', '>=', now()->subDays(14)->toDateString())
            ->count();

        $activeProfiles = SafetySurveillanceProfile::query()->where('is_deleted', false)->count();

        $goodCatches = HroSafetyEvent::query()
            ->whereIn('event_type', ['good_catch', 'near_miss'])
            ->where('reported_at', '>=', now()->subDays(30))
            ->count();

        $pdsaLinked = HroSafetyEvent::query()->whereNotNull('linked_pdsa_cycle_id')->count();
        $totalEvents = HroSafetyEvent::query()->count();
        $feedbackEvents = HroSafetyEvent::query()->whereNotNull('feedback_sent_at')->count();
        $feedbackPct = $totalEvents > 0 ? round(($feedbackEvents / $totalEvents) * 100, 1) : 100.0;

        $candorEvents = HroSafetyEvent::query()->where('candor_activated', true)->count();

        $totalEsc = HroSafetyEscalation::query()->where('is_deleted', false)->count();
        $closedLoopEsc = HroSafetyEscalation::query()->where('is_deleted', false)->whereNotNull('frontline_feedback_sent_at')->count();
        $escClosurePct = $totalEsc > 0 ? round(($closedLoopEsc / $totalEsc) * 100, 1) : 100.0;

        $news2Events = InpatientDeteriorationEvent::query()->where('is_deleted', false)->count();
        $sepsisBundles = SepsisBundle::query()->where('is_deleted', false)->count();

        $familyResolved = Schema::hasTable('prod.family_safety_escalations')
            ? FamilySafetyEscalation::query()->where('status', 'resolved')->count()
            : 0;

        $teachBackPct = 0.0;
        if (Schema::hasColumn('prod.encounters', 'teach_back_completed_at')) {
            $activeEnc = DB::table('prod.encounters')->where('status', 'active')->where('is_deleted', false)->count();
            $tbDone = DB::table('prod.encounters')
                ->where('status', 'active')
                ->where('is_deleted', false)
                ->whereNotNull('teach_back_completed_at')
                ->count();
            $teachBackPct = $activeEnc > 0 ? round(($tbDone / $activeEnc) * 100, 1) : 0.0;
        }

        return [
            'tier3_4_huddles_14d' => [
                'label' => 'Tier 3–4 Executive Huddles (14d)',
                'value' => $tier34Huddles,
                'display' => "{$tier34Huddles} huddles",
            ],
            'active_surveillance_profiles' => [
                'label' => 'Active Harm-Surveillance Profiles',
                'value' => $activeProfiles,
                'display' => "{$activeProfiles} patients",
            ],
            'good_catch_count_30d' => [
                'label' => 'Good Catches & Near-Misses (30d)',
                'value' => $goodCatches,
                'display' => "{$goodCatches} reported",
            ],
            'pdsa_linked_events' => [
                'label' => 'Safety Events Linked to PDSA',
                'value' => $pdsaLinked,
                'display' => "{$pdsaLinked} cycles",
            ],
            'closed_loop_feedback_pct' => [
                'label' => 'Reporter Closed-Loop Feedback',
                'value' => $feedbackPct,
                'display' => "{$feedbackPct}%",
            ],
            'candor_tracked_events' => [
                'label' => 'CANDOR-Tracked Events',
                'value' => $candorEvents,
                'display' => "{$candorEvents} active/logged",
            ],
            'escalation_closure_pct' => [
                'label' => 'Huddle Escalation Closed-Loop',
                'value' => $escClosurePct,
                'display' => "{$escClosurePct}%",
            ],
            'news2_monitored_events' => [
                'label' => 'NEWS2 / SEP-1 Surveillance Events',
                'value' => $news2Events + $sepsisBundles,
                'display' => "{$news2Events} NEWS2 · {$sepsisBundles} SEP-1",
            ],
            'family_escalations_resolved' => [
                'label' => 'Nightingale Condition-Help Resolved',
                'value' => $familyResolved,
                'display' => "{$familyResolved} resolved",
            ],
            'teach_back_completion_pct' => [
                'label' => 'Active Inpatient Teach-Back Completion',
                'value' => $teachBackPct,
                'display' => "{$teachBackPct}%",
            ],
        ];
    }

    /** @return array<string, mixed> */
    private function serializeEvent(HroSafetyEvent $e): array
    {
        return [
            'id' => (int) $e->hro_safety_event_id,
            'eventCode' => $e->event_code,
            'unitId' => $e->unit_id ? (int) $e->unit_id : null,
            'unitName' => $e->unit?->name ?? 'House-Wide',
            'encounterId' => $e->encounter_id ? (int) $e->encounter_id : null,
            'eventType' => $e->event_type,
            'harmLevel' => $e->harm_level,
            'category' => $e->category,
            'summary' => $e->summary,
            'immediateAction' => $e->immediate_action,
            'contributingFactors' => is_array($e->contributing_factors) ? $e->contributing_factors : [],
            'reportedByRole' => $e->reported_by_role,
            'anonymous' => (bool) $e->anonymous,
            'status' => $e->status,
            'candorActivated' => (bool) $e->candor_activated,
            'candorStatus' => $e->candor_status,
            'rcaSummary' => $e->rca_summary,
            'linkedPdsaCycleId' => $e->linked_pdsa_cycle_id ? (int) $e->linked_pdsa_cycle_id : null,
            'linkedPdsaTitle' => $e->pdsaCycle?->title,
            'linkedPdsaHref' => $e->linked_pdsa_cycle_id ? "/improvement/pdsa/{$e->linked_pdsa_cycle_id}" : null,
            'feedbackToReporter' => $e->feedback_to_reporter,
            'feedbackSentAt' => $e->feedback_sent_at?->toIso8601String(),
            'reportedAt' => $e->reported_at?->toIso8601String(),
            'closedAt' => $e->closed_at?->toIso8601String(),
        ];
    }
}
