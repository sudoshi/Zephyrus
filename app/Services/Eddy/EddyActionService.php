<?php

namespace App\Services\Eddy;

use App\Exceptions\EddyProposalConflictException;
use App\Models\Ops\Approval;
use App\Models\Ops\OperationalAction;
use App\Models\Ops\Recommendation;
use App\Models\User;
use App\Services\Ops\OperationalActionLifecycleService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * The "advice, not autopilot" action surface. Eddy PROPOSES; it never mutates a
 * domain table and never auto-executes. A proposal becomes governance records —
 * Recommendation(draft) → OperationalAction(draft) → Approval(pending) — that ride
 * the EXISTING OperationalActionLifecycleService inbox. A human (web session, which
 * can()s every ability) may approve; Eddy's scoped token (ops:draft, never
 * ops:approve) cannot. Every prescriptive proposal carries a runner-up + rationale.
 */
class EddyActionService
{
    /**
     * The allowlist of proposable action types. Each is a GOVERNANCE proposal
     * (a draft for human review), not a direct domain mutation. alert_key (P6)
     * is the provenance hint: the cockpit alert-key PREFIX family this action
     * canonically answers — actionForAlert() is the one place that resolves an
     * opened alert onto a catalog entry.
     *
     * @var array<string, array{tier:string, risk:string, label:string, recommendation_type:string, alert_key:?string}>
     */
    public const CATALOG = [
        'flag_barrier' => ['tier' => 'T1', 'risk' => 'low', 'label' => 'Flag a throughput/discharge barrier', 'recommendation_type' => 'eddy_barrier', 'alert_key' => null],
        'propose_huddle_action' => ['tier' => 'T1', 'risk' => 'low', 'label' => 'Propose a huddle action item', 'recommendation_type' => 'eddy_huddle_action', 'alert_key' => 'staffing.'],
        'propose_transport_dispatch' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Propose a transport dispatch', 'recommendation_type' => 'eddy_transport', 'alert_key' => 'flow.'],
        'propose_bed_placement' => ['tier' => 'T3', 'risk' => 'high', 'label' => 'Propose a bed placement', 'recommendation_type' => 'eddy_bed_placement', 'alert_key' => 'rtdc.'],
        'propose_surge_plan' => ['tier' => 'T3', 'risk' => 'critical', 'label' => 'Propose a surge / red-stretch plan', 'recommendation_type' => 'eddy_surge', 'alert_key' => 'ed.'],
        // Part X (X3): a crit care-pathway conformance deviation (from the Arena)
        // drafts a governed correction through the human gate. Full-key alert_key
        // so it routes ONLY the sepsis-bundle conformance metric — never the
        // other quality.* alerts (which keep their flag_barrier fallback).
        'flag_pathway_deviation' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Flag a care-pathway conformance deviation', 'recommendation_type' => 'eddy_pathway_deviation', 'alert_key' => 'quality.sepsis_conformance'],
        // Part X (X4): the governed AI copilot's two draft types. alert_key is null
        // on BOTH so actionForAlert() never auto-selects them (they are copilot-
        // invoked only) — X3's alert→action routing is unchanged, purely additive.
        'propose_pdsa_cycle' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Draft a PDSA improvement cycle', 'recommendation_type' => 'eddy_pdsa_cycle', 'alert_key' => null],
        'propose_pathway_correction' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Draft a care-pathway correction', 'recommendation_type' => 'eddy_pathway_correction', 'alert_key' => null],
        // Home Hospital (ACUM-PRD-HAH-001 §6.3, Phase 1): a crit home.* cockpit
        // alert (unacked critical vitals, blown response p90, waiver-visit
        // breach) pre-seeds a draft escalation-response proposal. Draft-only,
        // human-approved — escalation authority stays with the clinical team.
        'propose_escalation_response' => ['tier' => 'T3', 'risk' => 'high', 'label' => 'Propose a home-episode escalation response', 'recommendation_type' => 'eddy_home_escalation', 'alert_key' => 'home.'],
        // Home Hospital Phase 3 (§6.3): the remaining six draft-only actions —
        // the Post-Acute and Care Transition Agent's catalog. alert_key null on
        // all six so actionForAlert() keeps routing crit home.* alerts to
        // propose_escalation_response; these are composer/copilot-invoked.
        'propose_hah_enrollment' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Propose Hospital-at-Home enrollment for a home-eligible patient', 'recommendation_type' => 'eddy_hah_enrollment', 'alert_key' => null],
        'propose_stepdown_cohort' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Propose a step-down decant cohort', 'recommendation_type' => 'eddy_stepdown_cohort', 'alert_key' => null],
        'propose_visit_reschedule' => ['tier' => 'T1', 'risk' => 'low', 'label' => 'Propose a home-visit reschedule', 'recommendation_type' => 'eddy_visit_reschedule', 'alert_key' => null],
        'flag_rpm_gap' => ['tier' => 'T1', 'risk' => 'low', 'label' => 'Flag an RPM monitoring gap', 'recommendation_type' => 'eddy_rpm_gap', 'alert_key' => null],
        'propose_home_discharge' => ['tier' => 'T2', 'risk' => 'medium', 'label' => 'Propose a home-episode discharge', 'recommendation_type' => 'eddy_home_discharge', 'alert_key' => null],
        'flag_transition_barrier' => ['tier' => 'T1', 'risk' => 'low', 'label' => 'Flag a transition-of-care barrier', 'recommendation_type' => 'eddy_transition_barrier', 'alert_key' => null],
    ];

    /**
     * P6 workstream 4 — resolve an opened cockpit alert onto the catalog
     * action the EddyDock pre-seeds with. Deterministic and severity-aware:
     * crit alerts in a domain with a heavyweight response map to it (the
     * acceptance case: a crit ED alert → propose_surge_plan); warns and
     * unmapped domains fall back to the low-risk barrier flag — never
     * escalate a proposal past what the alert earns.
     */
    public static function actionForAlert(string $alertKey, string $status): string
    {
        if ($status === 'crit') {
            foreach (self::CATALOG as $actionType => $spec) {
                if ($spec['alert_key'] !== null && str_starts_with($alertKey, $spec['alert_key'])) {
                    return $actionType;
                }
            }
        }

        if (str_starts_with($alertKey, 'staffing.')) {
            return 'propose_huddle_action';
        }

        return 'flag_barrier';
    }

    public function __construct(
        private readonly OperationalActionLifecycleService $lifecycle,
        private readonly EddyApprovalNotifier $notifier,
        private readonly EddyLearningService $learning,
    ) {}

    public function catalog(): array
    {
        $catalog = [];
        foreach (self::CATALOG as $actionType => $spec) {
            $catalog[$actionType] = $this->catalogEntry($actionType, $spec);
        }

        return $catalog;
    }

    public function isProposable(string $actionType): bool
    {
        return array_key_exists($actionType, self::CATALOG);
    }

    public function minimumRoleForAction(string $actionType): string
    {
        if (! $this->isProposable($actionType)) {
            throw new InvalidArgumentException("Action type [{$actionType}] is not proposable by Eddy.");
        }

        return $this->minimumRole(self::CATALOG[$actionType]);
    }

    public function userMeetsMinimumRole(User $actor, string $actionType, ?string $roleOverride = null): bool
    {
        $minimum = $this->minimumRoleForAction($actionType);

        return $this->highestRoleRank($actor, $roleOverride) >= $this->roleRank($minimum);
    }

    /**
     * @param  array<string, mixed>  $spec
     * @return array<string, mixed>
     */
    private function catalogEntry(string $actionType, array $spec): array
    {
        return $spec + [
            'minimum_role' => $this->minimumRole($spec),
            'scope' => [
                'allowed_surfaces' => ['house', 'dashboard', 'rtdc', 'patient_flow_4d', 'transport', 'evs', 'staffing', 'periop', 'quality'],
                'requires_scope_key' => false,
            ],
            'write_tier' => $spec['tier'],
            'phi_policy' => [
                'patient_identifiers_allowed' => false,
                'prompt_policy' => 'phi_minimized',
                'push_payload_policy' => 'phi_free_doorbell_only',
            ],
            'dry_run' => [
                'required' => true,
                'preview_fields' => ['title', 'rationale', 'runner_up', 'params'],
            ],
            'execution_adapter' => [
                'type' => 'governance_lifecycle',
                'adapter' => OperationalActionLifecycleService::class,
                'direct_domain_mutation' => false,
            ],
            'rollback' => [
                'classification' => 'approval_reversible_before_execution',
                'procedure' => 'Reject the pending approval or override/expire the operational action before execution.',
            ],
            'audit' => [
                'records' => ['ops.recommendations', 'ops.actions', 'ops.approvals'],
                'decision_event' => 'ops.approvals.decision',
                'created_by_source' => 'eddy',
            ],
            'mobile_available' => true,
            'requires_human_approval' => true,
            'draft_only_for_agent_tokens' => true,
            'action_type' => $actionType,
        ];
    }

    /** @param array<string, mixed> $spec */
    private function minimumRole(array $spec): string
    {
        return match ($spec['tier'] ?? 'T1') {
            'T3' => 'capacity_lead',
            'T2' => 'bed_manager',
            default => 'user',
        };
    }

    /**
     * Create governance records for an Eddy proposal. When $approve is true AND the
     * actor is allowed to approve (web-session human — tokenCan('ops:approve')),
     * the proposal is immediately approved through the existing lifecycle service.
     * Eddy's scoped token can NEVER approve (it lacks ops:approve), so its proposals
     * always land as draft/pending for a human.
     *
     * @param  array<string, mixed>  $proposal
     * @return array<string, mixed>
     */
    public function propose(User $actor, array $proposal, bool $approve = false): array
    {
        $actionType = (string) ($proposal['action_type'] ?? '');
        if (! $this->isProposable($actionType)) {
            throw new InvalidArgumentException("Action type [{$actionType}] is not proposable by Eddy.");
        }

        $spec = self::CATALOG[$actionType];
        if (! $this->userMeetsMinimumRole($actor, $actionType)) {
            throw new AuthorizationException("The {$this->minimumRole($spec)} role is required to propose {$actionType}.");
        }

        $title = trim((string) ($proposal['title'] ?? $spec['label']));
        $surface = (string) ($proposal['surface'] ?? 'house');

        $action = DB::transaction(function () use ($actor, $proposal, $actionType, $spec, $title, $surface): OperationalAction {
            $recommendation = Recommendation::create([
                'recommendation_uuid' => (string) Str::uuid(),
                'recommendation_type' => $spec['recommendation_type'],
                'scope_type' => $surface,
                'scope_key' => $proposal['scope_key'] ?? null,
                // Part X seam 3: the open prod.barriers row this proposal answers, so
                // an approved corrective action can be traced back to its barrier
                // (null for proposals not born of a barrier).
                'barrier_id' => $proposal['barrier_id'] ?? null,
                // Part X P4: the REVIEW barrier id this action targets (flow/care/human),
                // so the 48h Review can fold the draft + outcome back onto the barrier.
                'target_ref' => $proposal['target_ref'] ?? null,
                'title' => $title,
                'rationale' => $proposal['rationale'] ?? null,
                'risk_level' => $spec['risk'],
                'status' => 'draft',
                'created_by_source' => 'eddy',
                'expected_impact' => $proposal['expected_impact'] ?? [],
                'evidence' => [
                    'runner_up' => $proposal['runner_up'] ?? null,
                    'tier' => $spec['tier'],
                    'proposed_by' => 'eddy',
                    'revision' => 1,
                    // P6: which cockpit alert spawned this proposal (null when
                    // the operator opened Eddy without an alert hand-off).
                    'alert_key' => $proposal['alert_key'] ?? null,
                ],
            ]);

            $action = OperationalAction::create([
                'action_uuid' => (string) Str::uuid(),
                'recommendation_id' => $recommendation->recommendation_id,
                'action_type' => $actionType,
                'status' => 'draft',
                'payload' => $proposal['params'] ?? [],
            ]);

            Approval::create([
                'approval_uuid' => (string) Str::uuid(),
                'action_id' => $action->action_id,
                'status' => 'pending',
                'requested_by_user_id' => $actor->id,
                'reason' => "Proposed by Eddy ({$spec['tier']}).",
            ]);

            return $action;
        });

        $approval = $action->approvals()->latest('approval_id')->firstOrFail();

        // $approve is the ALREADY-GATED decision (the controller enforces that only a
        // human may approve; Eddy's scoped token can never reach $approve === true).
        $approved = false;
        if ($approve) {
            $this->lifecycle->decideApproval($approval, 'approved', 'Approved via Eddy dock.', $actor->id);
            $this->learning->recordDecision($actor, $actionType, 'approved');   // Phase 6 learning signal
            $approved = true;
        }

        // Pending (not auto-approved) → ring the PHI-free Hummingbird doorbell so an
        // approver can review on mobile. Resolves to the actor unless an explicit
        // approver target is given. No-op when push is disabled (the default).
        if (! $approved) {
            $approver = $this->resolveApprover($actor, $proposal['notify_user_id'] ?? null);
            $this->notifier->notifyApprover($approval->refresh(), $approver);
        }

        $action->refresh();

        return [
            'action_uuid' => $action->action_uuid,
            'approval_id' => $approval->approval_id,
            'approval_uuid' => $approval->approval_uuid,
            'action_type' => $actionType,
            'tier' => $spec['tier'],
            'risk' => $spec['risk'],
            'title' => $title,
            'version' => 1,
            'status' => $action->status,        // 'approved' if auto-approved, else 'draft'
            'approved' => $approved,
        ];
    }

    /**
     * Edit a pending Eddy draft proposal with optimistic version locking (Glance pattern).
     * Increments Recommendation.evidence.revision so stale tabs cannot approve outdated edits.
     *
     * @param  array<string, mixed>  $patch
     * @return array<string, mixed>
     */
    public function editDraft(User $actor, string $approvalUuid, int $expectedVersion, array $patch): array
    {
        return DB::transaction(function () use ($actor, $approvalUuid, $expectedVersion, $patch): array {
            $approval = Approval::query()
                ->where('approval_uuid', $approvalUuid)
                ->lockForUpdate()
                ->firstOrFail();

            $action = OperationalAction::query()
                ->where('action_id', $approval->action_id)
                ->lockForUpdate()
                ->firstOrFail();

            $recommendation = Recommendation::query()
                ->where('recommendation_id', $action->recommendation_id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeDraftMutation($actor, $approval, $action, $recommendation);

            $evidence = is_array($recommendation->evidence) ? $recommendation->evidence : [];
            $currentVersion = max(1, (int) ($evidence['revision'] ?? 1));

            if ($approval->status !== 'pending') {
                throw new EddyProposalConflictException(
                    'ALREADY_DECIDED',
                    "Proposal cannot be edited because it is already {$approval->status}.",
                    $currentVersion,
                    (string) $approval->status,
                );
            }

            if ($currentVersion !== $expectedVersion) {
                throw new EddyProposalConflictException(
                    'VERSION_MISMATCH',
                    'Proposal was modified in another session — refresh before editing.',
                    $currentVersion,
                    (string) $approval->status,
                );
            }

            $nextVersion = $currentVersion + 1;
            $evidence['revision'] = $nextVersion;
            if (array_key_exists('runner_up', $patch)) {
                $evidence['runner_up'] = $patch['runner_up'];
            }

            if (isset($patch['title']) && trim((string) $patch['title']) !== '') {
                $recommendation->title = trim((string) $patch['title']);
            }
            if (array_key_exists('rationale', $patch)) {
                $recommendation->rationale = $patch['rationale'];
            }
            if (array_key_exists('scope_key', $patch)) {
                $recommendation->scope_key = $patch['scope_key'];
            }
            $recommendation->evidence = $evidence;
            $recommendation->save();

            if (array_key_exists('params', $patch) && is_array($patch['params'])) {
                $action->payload = $patch['params'];
                $action->save();
            }

            $spec = self::CATALOG[$action->action_type] ?? ['tier' => 'T1', 'risk' => 'low'];

            return [
                'action_uuid' => $action->action_uuid,
                'approval_id' => $approval->approval_id,
                'approval_uuid' => $approval->approval_uuid,
                'action_type' => $action->action_type,
                'tier' => $spec['tier'],
                'risk' => $spec['risk'],
                'title' => $recommendation->title,
                'rationale' => $recommendation->rationale,
                'runner_up' => $evidence['runner_up'] ?? null,
                'params' => $action->payload ?? [],
                'version' => $nextVersion,
                'status' => $action->status,
                'approved' => false,
            ];
        });
    }

    /**
     * Atomically claim and approve a pending Eddy draft proposal at an exact version.
     * Prevents two-tab or Web+Mobile double-approvals via row lock + version check.
     *
     * @return array<string, mixed>
     */
    public function approveDraft(User $actor, string $approvalUuid, int $expectedVersion): array
    {
        return DB::transaction(function () use ($actor, $approvalUuid, $expectedVersion): array {
            $approval = Approval::query()
                ->where('approval_uuid', $approvalUuid)
                ->lockForUpdate()
                ->firstOrFail();

            $action = OperationalAction::query()
                ->where('action_id', $approval->action_id)
                ->lockForUpdate()
                ->firstOrFail();

            $recommendation = Recommendation::query()
                ->where('recommendation_id', $action->recommendation_id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorizeDraftMutation($actor, $approval, $action, $recommendation);

            $evidence = is_array($recommendation->evidence) ? $recommendation->evidence : [];
            $currentVersion = max(1, (int) ($evidence['revision'] ?? 1));

            if ($approval->status !== 'pending') {
                throw new EddyProposalConflictException(
                    'ALREADY_DECIDED',
                    "This proposal was already {$approval->status}.",
                    $currentVersion,
                    (string) $approval->status,
                );
            }

            if ($currentVersion !== $expectedVersion) {
                throw new EddyProposalConflictException(
                    'VERSION_MISMATCH',
                    'Proposal changed since you opened it — review the latest revision before approving.',
                    $currentVersion,
                    (string) $approval->status,
                );
            }

            $this->lifecycle->decideApproval($approval, 'approved', 'Approved via Eddy dock.', $actor->id);
            $this->learning->recordDecision($actor, $action->action_type, 'approved');
            $action->refresh();

            $spec = self::CATALOG[$action->action_type] ?? ['tier' => 'T1', 'risk' => 'low'];

            return [
                'action_uuid' => $action->action_uuid,
                'approval_id' => $approval->approval_id,
                'approval_uuid' => $approval->approval_uuid,
                'action_type' => $action->action_type,
                'tier' => $spec['tier'],
                'risk' => $spec['risk'],
                'title' => $recommendation->title,
                'version' => $currentVersion,
                'status' => $action->status,
                'approved' => true,
            ];
        });
    }

    private function authorizeDraftMutation(
        User $actor,
        Approval $approval,
        OperationalAction $action,
        Recommendation $recommendation,
    ): void {
        if ($recommendation->created_by_source !== 'eddy') {
            throw new AuthorizationException('Only Eddy-sourced proposals can be modified via this endpoint.');
        }

        $isOwner = (int) $approval->requested_by_user_id === (int) $actor->id;
        $isAdmin = $actor->hasRole(['super-admin', 'admin']);
        if (! $isOwner && ! $isAdmin) {
            throw new AuthorizationException('You are not authorized to modify this proposal.');
        }

        if (! $this->userMeetsMinimumRole($actor, $action->action_type)) {
            $minimum = $this->minimumRoleForAction($action->action_type);
            throw new AuthorizationException("The {$minimum} role is required for {$action->action_type}.");
        }
    }

    /**
     * Resolve who should receive the approval doorbell. Defaults to the proposing
     * actor; an explicit, valid user id overrides (a future approver-routing policy
     * can supply this). An unresolvable id falls back to the actor — never null,
     * so the seam can't silently drop a pending approval.
     */
    private function resolveApprover(User $actor, mixed $notifyUserId): User
    {
        if ($notifyUserId !== null && (int) $notifyUserId !== (int) $actor->id) {
            $target = User::find((int) $notifyUserId);
            if ($target) {
                return $target;
            }
        }

        return $actor;
    }

    private function highestRoleRank(User $actor, ?string $roleOverride = null): int
    {
        $roles = collect([$roleOverride, $actor->role])
            ->merge($actor->getRoleNames())
            ->filter()
            ->map(fn (string $role): int => $this->roleRank($role));

        return $roles->isEmpty() ? -1 : (int) $roles->max();
    }

    private function roleRank(string $role): int
    {
        return match (str_replace([' ', '-'], '_', strtolower($role))) {
            'super_admin', 'superuser', 'ops_leader', 'admin' => 30,
            'capacity_lead', 'house_supervisor' => 20,
            'bed_manager' => 10,
            'charge_nurse',
            'hospitalist',
            'intensivist',
            'transport',
            'evs',
            'staffing_coordinator',
            'pi_lead',
            'periop_manager',
            'or_nurse',
            'user' => 0,
            default => -1,
        };
    }
}
