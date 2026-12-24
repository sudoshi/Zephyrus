<?php

namespace App\Services\Eddy;

use App\Models\Ops\Approval;
use App\Models\User;
use Illuminate\Support\Facades\Schema;

/**
 * Powers Eddy 2.0's Expanded Live Context Rail and bounded Huddle Prep Dossier.
 * Single operational truth: reuses EddyContextService + ops.approvals with zero
 * fabricated figures and zero patient identifiers.
 */
class EddyRailService
{
    public function __construct(
        private readonly EddyContextService $context,
    ) {}

    /**
     * Live operational rail snapshot for the Expanded Command Mode.
     *
     * @return array<string, mixed>
     */
    public function railFor(User $user, string $surface): array
    {
        $live = $this->context->forSurface($user, $surface);

        return [
            'generated_at' => $live['generated_at'] ?? now()->toIso8601String(),
            'surface' => $surface,
            'capacity' => $live['capacity'] ?? [],
            'source_freshness' => $live['source_freshness'] ?? [],
            'sources' => $live['sources'] ?? [],
            'findings' => array_slice((array) ($live['findings'] ?? []), 0, 5),
            'governance' => $live['governance'] ?? null,
            'pending_approvals' => $this->pendingApprovals($user),
        ];
    }

    /**
     * Bounded, deterministic Huddle Prep Dossier combining live capacity pressure,
     * honest feed freshness, top barriers/findings, and pending approvals.
     *
     * @return array<string, mixed>
     */
    public function huddlePrepFor(User $user, string $surface): array
    {
        $rail = $this->railFor($user, $surface);
        $cap = is_array($rail['capacity']) ? $rail['capacity'] : [];
        $freshness = is_array($rail['source_freshness']) ? $rail['source_freshness'] : [];
        $findings = is_array($rail['findings']) ? $rail['findings'] : [];
        $pending = is_array($rail['pending_approvals']) ? $rail['pending_approvals'] : [];

        $lag = $freshness['census_lag_minutes'] ?? null;
        $lagLabel = $lag === null ? 'no timestamp recorded' : "{$lag}m old";

        $lines = [
            '### 15-Minute Huddle Prep Dossier (`'.strtoupper($surface).'`)',
        ];

        if (($freshness['status'] ?? null) === 'warning' || $lag === null || (is_numeric($lag) && (int) $lag > 60)) {
            $lines[] = "> **Data Trust Caution:** Census snapshot is {$lagLabel}. Confirm live feed freshness before committing bed moves.";
        }

        $lines[] = '';
        $lines[] = '| Metric | Value |';
        $lines[] = '| --- | --- |';
        $lines[] = '| Available / Occupied / Blocked Beds | '.$this->v($cap['available_beds'] ?? null).' / '.$this->v($cap['occupied_beds'] ?? null).' / '.$this->v($cap['blocked_beds'] ?? null).' |';
        $lines[] = '| Net Beds (Pending Admits) | '.$this->v($cap['net_beds'] ?? null).' ('.$this->v($cap['pending_admits'] ?? null).' pending) |';
        $lines[] = '| ED Boarders | '.$this->v($cap['ed_boarders'] ?? null).' |';
        $lines[] = '| Transports at SLA Risk | '.$this->v($cap['transport_at_risk'] ?? null).' |';
        $lines[] = '| Risk Score | '.$this->v($cap['risk_score'] ?? null).'/100 |';

        $notable = array_values(array_filter(
            $findings,
            static fn (array $f): bool => in_array((string) ($f['status'] ?? ''), ['critical', 'warning'], true),
        ));
        if ($notable !== []) {
            $lines[] = '';
            $lines[] = '**Priority Signals:**';
            foreach (array_slice($notable, 0, 4) as $f) {
                $lines[] = '- **['.strtoupper((string) ($f['status'] ?? 'INFO')).']** '.(string) ($f['detail'] ?? '');
            }
        }

        if ($pending !== []) {
            $lines[] = '';
            $lines[] = '**Pending Eddy Approvals ('.count($pending).'):**';
            foreach (array_slice($pending, 0, 4) as $p) {
                $lines[] = '- `'.(string) $p['tier'].'` **'.(string) $p['title'].'** (v'.(int) $p['version'].')';
            }
        }

        $markdown = implode("\n", $lines);

        $draftBody = implode("\n", [
            'HUDDLE PREP BRIEF — '.strtoupper($surface),
            'Generated: '.now()->toIso8601String()." (Census: {$lagLabel})",
            '',
            'CAPACITY:',
            '- Available: '.$this->v($cap['available_beds'] ?? null).' | Occupied: '.$this->v($cap['occupied_beds'] ?? null).' | Blocked: '.$this->v($cap['blocked_beds'] ?? null),
            '- Net Beds: '.$this->v($cap['net_beds'] ?? null).' ('.$this->v($cap['pending_admits'] ?? null).' pending admits)',
            '- ED Boarders: '.$this->v($cap['ed_boarders'] ?? null).' | Transports at SLA risk: '.$this->v($cap['transport_at_risk'] ?? null).' | Risk: '.$this->v($cap['risk_score'] ?? null).'/100',
            '',
            'PENDING APPROVALS: '.count($pending),
            ...array_map(
                static fn (array $p): string => '- ['.(string) $p['tier'].'] '.(string) $p['title'],
                array_slice($pending, 0, 5),
            ),
        ]);

        return [
            'surface' => $surface,
            'generated_at' => $rail['generated_at'],
            'markdown' => $markdown,
            'sources' => $rail['sources'],
            'pending_count' => count($pending),
            'draft' => [
                'kind' => 'huddle_brief',
                'label' => 'Huddle Prep Brief',
                'subject' => 'Huddle Prep — '.strtoupper($surface),
                'body' => $draftBody,
            ],
            'follow_ups' => [
                'Check feed freshness',
                'Draft escalation memo',
                '/timer 15m post-huddle follow-up',
            ],
        ];
    }

    /**
     * Pending Eddy-sourced approvals visible to this operator (PHI-free).
     *
     * @return array<int, array<string, mixed>>
     */
    private function pendingApprovals(User $user): array
    {
        if (! Schema::hasTable('ops.approvals') || ! Schema::hasTable('ops.actions') || ! Schema::hasTable('ops.recommendations')) {
            return [];
        }

        $isAdmin = $user->hasRole(['super-admin', 'admin']);

        return Approval::query()
            ->with(['action.recommendation'])
            ->where('status', 'pending')
            ->when(! $isAdmin, fn ($q) => $q->where('requested_by_user_id', $user->id))
            ->whereHas('action.recommendation', fn ($q) => $q->where('created_by_source', 'eddy'))
            ->orderByDesc('approval_id')
            ->limit(6)
            ->get()
            ->map(static function (Approval $approval): array {
                $action = $approval->action;
                $rec = $action?->recommendation;
                $evidence = is_array($rec?->evidence) ? $rec->evidence : [];
                $spec = EddyActionService::CATALOG[$action?->action_type ?? ''] ?? ['tier' => 'T1', 'risk' => 'low'];

                return [
                    'approval_uuid' => $approval->approval_uuid,
                    'action_uuid' => $action?->action_uuid,
                    'action_type' => $action?->action_type ?? 'flag_barrier',
                    'title' => $rec?->title ?? 'Pending proposal',
                    'rationale' => $rec?->rationale,
                    'tier' => $evidence['tier'] ?? $spec['tier'],
                    'risk' => $rec?->risk_level ?? $spec['risk'],
                    'version' => max(1, (int) ($evidence['revision'] ?? 1)),
                    'created_at' => $approval->created_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();
    }

    private function v(mixed $value): string
    {
        return $value === null ? 'Not recorded' : (string) $value;
    }
}
