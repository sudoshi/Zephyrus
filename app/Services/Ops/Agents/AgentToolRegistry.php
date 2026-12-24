<?php

namespace App\Services\Ops\Agents;

use App\Models\User;
use App\Services\Analytics\OperationsAnalyticsService;
use App\Services\Cockpit\SnapshotBuilder;
use App\Services\Ops\InterventionAttributionService;
use App\Support\Operations\DurationFormatter;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

class AgentToolRegistry
{
    public function __construct(
        private readonly OperationsAnalyticsService $analytics,
        private readonly InterventionAttributionService $interventions,
    ) {}

    /** @return array<string,array<string,mixed>> */
    public function tools(): array
    {
        return [
            'capacity.snapshot' => [
                'label' => 'Capacity snapshot',
                'description' => 'Read-only current capacity, ED boarding, bed request, and transport risk summary.',
                'read_only' => true,
                'minimum_role' => 'user',
            ],
            'data_quality.summary' => [
                'label' => 'Data quality summary',
                'description' => 'Rules-only analytics governance and source freshness summary.',
                'read_only' => true,
                'minimum_role' => 'user',
            ],
            'executive_brief.compose' => [
                'label' => 'Executive brief composer',
                'description' => 'Read-only synthesis of capacity, root causes, governed plan, measured impact, and source lineage.',
                'read_only' => true,
                'minimum_role' => 'user',
            ],
        ];
    }

    /** @param array<string,mixed> $payload */
    public function call(string $toolKey, array $payload, ?User $actor): array
    {
        $tool = $this->tools()[$toolKey] ?? null;
        if ($tool === null) {
            throw new RuntimeException("Unknown agent tool [{$toolKey}].");
        }

        $this->authorizeTool($toolKey, $tool, $actor);

        if (($tool['read_only'] ?? false) !== true) {
            throw new RuntimeException("Agent tool [{$toolKey}] is not available to read-only agents.");
        }

        return match ($toolKey) {
            'capacity.snapshot' => $this->cachedCapacitySnapshot(),
            'data_quality.summary' => $this->analytics->dataQuality(),
            'executive_brief.compose' => $this->executiveBrief(),
            default => throw new RuntimeException("Unhandled agent tool [{$toolKey}]."),
        };
    }

    /**
     * Single-snapshot discipline (Zephyrus 2.0 P1): the cockpit SnapshotBuilder
     * embeds this tool's document in the cached cockpit snapshot every minute;
     * reading it back here means Eddy's worldview and the cockpit are the SAME
     * numbers — a proposal can never cite stale figures against the alert that
     * spawned it. Falls back to a live computation when the cache is cold.
     */
    private function cachedCapacitySnapshot(): array
    {
        $cached = Cache::get(SnapshotBuilder::CACHE_KEY);
        $capacity = is_array($cached) ? ($cached['capacitySnapshot'] ?? null) : null;

        if (is_array($capacity) && ($capacity['tool'] ?? null) === 'capacity.snapshot') {
            return $capacity;
        }

        return $this->capacitySnapshot();
    }

    public function redact(mixed $value): mixed
    {
        if (is_array($value)) {
            $redacted = [];
            foreach ($value as $key => $item) {
                $keyString = is_string($key) ? $key : (string) $key;
                $redacted[$key] = $this->isPhiKey($keyString) ? '[redacted]' : $this->redact($item);
            }

            return $redacted;
        }

        return $value;
    }

    /** @return array<string,mixed> */
    /** Public for the cockpit SnapshotBuilder, which embeds this document. */
    public function capacitySnapshot(): array
    {
        $capacity = $this->capacity();
        $pendingAdmits = $this->countRows('prod.bed_requests', fn (Builder $query) => $query
            ->where('status', 'pending')
            ->where('is_deleted', false));
        $edBoarders = $this->countRows('prod.ed_visits', fn (Builder $query) => $query
            ->where('disposition', 'admitted')
            ->whereNull('bed_assigned_at')
            ->where('is_deleted', false));
        $transportAtRisk = $this->countRows('prod.transport_requests', fn (Builder $query) => $query
            ->whereIn('status', ['requested', 'assigned', 'in_progress', 'escalated'])
            ->where(function (Builder $inner): void {
                $inner->where('priority', 'stat')
                    ->orWhere('needed_at', '<', now());
            })
            ->where('is_deleted', false));
        $netBeds = $capacity['available'] - $pendingAdmits;
        $riskScore = min(100, max(0, (int) round(
            max(0, -$netBeds) * 10
            + min(20, $edBoarders) * 2
            + min(20, $transportAtRisk) * 2
                + min(20, $capacity['blocked']) * 1.5
        )));
        $latestCensusAt = $capacity['latest_census_at'] ? Carbon::parse($capacity['latest_census_at']) : null;
        $censusLagMinutes = $latestCensusAt ? (int) $latestCensusAt->diffInMinutes(now()) : null;
        $sourceFreshnessStatus = $censusLagMinutes === null || $censusLagMinutes > 60 ? 'warning' : 'success';
        $status = $riskScore >= 70 ? 'critical' : ($riskScore >= 40 ? 'warning' : 'success');
        if ($status === 'success' && $sourceFreshnessStatus === 'warning') {
            $status = 'warning';
        }

        return [
            'tool' => 'capacity.snapshot',
            'generatedAtIso' => now()->toIso8601String(),
            'status' => $status,
            'summary' => [
                'staffedBeds' => $capacity['staffed'],
                'occupiedBeds' => $capacity['occupied'],
                'availableBeds' => $capacity['available'],
                'blockedBeds' => $capacity['blocked'],
                'pendingAdmits' => $pendingAdmits,
                'edBoarders' => $edBoarders,
                'transportAtRisk' => $transportAtRisk,
                'netBeds' => $netBeds,
                'riskScore' => $riskScore,
                'latestCensusAtIso' => $latestCensusAt?->toIso8601String(),
                'censusLagMinutes' => $censusLagMinutes,
                'sourceFreshnessStatus' => $sourceFreshnessStatus,
            ],
            'findings' => $this->capacityFindings($netBeds, $edBoarders, $transportAtRisk, $capacity['blocked'], $sourceFreshnessStatus, $censusLagMinutes),
            'sourceTables' => ['prod.census_snapshots', 'prod.bed_requests', 'prod.ed_visits', 'prod.transport_requests'],
        ];
    }

    /** @return array{staffed:int,occupied:int,available:int,blocked:int,latest_census_at:?string} */
    private function capacity(): array
    {
        if (! Schema::hasTable('prod.census_snapshots')) {
            return ['staffed' => 0, 'occupied' => 0, 'available' => 0, 'blocked' => 0, 'latest_census_at' => null];
        }

        $row = DB::selectOne(<<<'SQL'
            WITH latest AS (
                SELECT DISTINCT ON (unit_id)
                    unit_id, staffed_beds, occupied, available, blocked, captured_at
                FROM prod.census_snapshots
                ORDER BY unit_id, captured_at DESC
            )
            SELECT
                COALESCE(SUM(staffed_beds), 0) AS staffed,
                COALESCE(SUM(occupied), 0) AS occupied,
                COALESCE(SUM(available), 0) AS available,
                COALESCE(SUM(blocked), 0) AS blocked,
                MAX(captured_at) AS latest_census_at
            FROM latest
        SQL);

        return [
            'staffed' => (int) ($row->staffed ?? 0),
            'occupied' => (int) ($row->occupied ?? 0),
            'available' => (int) ($row->available ?? 0),
            'blocked' => (int) ($row->blocked ?? 0),
            'latest_census_at' => $row->latest_census_at ?? null,
        ];
    }

    /** @return array<int,array<string,mixed>> */
    private function capacityFindings(int $netBeds, int $edBoarders, int $transportAtRisk, int $blockedBeds, string $sourceFreshnessStatus, ?int $censusLagMinutes): array
    {
        return collect([
            [
                'key' => 'capacity_source_freshness',
                'status' => $sourceFreshnessStatus,
                'detail' => $censusLagMinutes === null
                    ? 'Capacity census has no timestamped observations.'
                    : 'Latest capacity census is '.DurationFormatter::minutes($censusLagMinutes).' old.',
                'recommendedAction' => 'Confirm census feed freshness before acting on capacity-agent findings.',
            ],
            [
                'key' => 'net_bed_deficit',
                'status' => $netBeds < 0 ? 'critical' : ($netBeds <= 3 ? 'warning' : 'success'),
                'detail' => "{$netBeds} net beds after pending admits.",
                'recommendedAction' => 'Review bed placement, EVS readiness, and discharge pull-forward opportunities.',
            ],
            [
                'key' => 'ed_boarding',
                'status' => $edBoarders > 0 ? 'warning' : 'success',
                'detail' => "{$edBoarders} admitted ED patients are awaiting beds.",
                'recommendedAction' => 'Prioritize admitted ED patients in the next capacity huddle.',
            ],
            [
                'key' => 'transport_risk',
                'status' => $transportAtRisk > 0 ? 'warning' : 'success',
                'detail' => "{$transportAtRisk} active transport requests are stat or overdue.",
                'recommendedAction' => 'Review transport escalation pool before assigning new non-urgent moves.',
            ],
            [
                'key' => 'blocked_beds',
                'status' => $blockedBeds > 0 ? 'warning' : 'success',
                'detail' => "{$blockedBeds} beds are blocked in latest census snapshots.",
                'recommendedAction' => 'Route blocked capacity to the accountable owner before the next bed meeting.',
            ],
        ])
            ->reject(fn (array $finding): bool => $finding['status'] === 'success')
            ->values()
            ->all();
    }

    /** @return array<string,mixed> */
    private function executiveBrief(): array
    {
        $capacity = $this->capacitySnapshot();
        $dataQuality = $this->analytics->dataQuality();
        $impact = $this->interventions->dashboard();
        $staffingGap = $this->staffingGap();
        $capacitySummary = $capacity['summary'];

        $openRecommendations = $this->openRecommendations();
        $pendingApprovals = (int) $this->countRows('ops.approvals', fn (Builder $query) => $query->where('status', 'pending'));
        $draftActions = (int) $this->countRows('ops.actions', fn (Builder $query) => $query->where('status', 'draft'));

        $dqSummary = $dataQuality['summary'] ?? [];
        $criticalSources = (int) ($dqSummary['critical'] ?? 0);
        $warningSources = (int) ($dqSummary['warning'] ?? 0);
        $sourceTrustStatus = $criticalSources > 0 ? 'critical' : ($warningSources > 0 ? 'warning' : 'success');
        $sourceMap = collect($dataQuality['sourceMap'] ?? []);
        $hasRecords = fn (string $key): bool => (int) ($sourceMap->firstWhere('sourceKey', $key)['recordCount'] ?? 0) > 0;
        $hasCensus = $capacitySummary['staffedBeds'] > 0;

        // A source with no records is a warning, never a silent zero: rows that pass are dropped below.
        $situation = collect([
            [
                'domain' => 'Capacity',
                'status' => match (true) {
                    ! $hasCensus => 'warning',
                    $capacitySummary['netBeds'] < 0 => 'critical',
                    $capacitySummary['netBeds'] <= 3 => 'warning',
                    default => 'success',
                },
                'detail' => $hasCensus
                    ? "{$capacitySummary['netBeds']} net beds after pending admits; risk score {$capacitySummary['riskScore']}."
                    : 'No census is recorded, so net beds are unknown.',
            ],
            [
                'domain' => 'Emergency',
                'status' => $capacitySummary['edBoarders'] > 0 || ! $hasRecords('ed_flow') ? 'warning' : 'success',
                'detail' => $hasRecords('ed_flow')
                    ? "{$capacitySummary['edBoarders']} admitted ED patients awaiting beds."
                    : 'No ED visits are recorded, so boarding is unknown.',
            ],
            [
                'domain' => 'Transport',
                'status' => $capacitySummary['transportAtRisk'] > 0 || ! $hasRecords('transport_operations') ? 'warning' : 'success',
                'detail' => $hasRecords('transport_operations')
                    ? "{$capacitySummary['transportAtRisk']} active transport requests are stat or overdue."
                    : 'No transport requests are recorded, so transport risk is unknown.',
            ],
            [
                'domain' => 'Staffing',
                'status' => match (true) {
                    $staffingGap['plans'] === 0 => 'warning',
                    $staffingGap['gap'] > 0 => $staffingGap['critical'] ? 'critical' : 'warning',
                    default => 'success',
                },
                'detail' => match (true) {
                    $staffingGap['plans'] === 0 => 'No staffing plan is recorded for today, so gaps are unknown.',
                    // The query sums every plan dated today, not one shift.
                    $staffingGap['gap'] > 0 => "{$staffingGap['units']} units are short a total of {$staffingGap['gap']} staff across today's plans.",
                    default => "No staffing gaps in today's plans.",
                },
            ],
            [
                'domain' => 'Data quality',
                'status' => $sourceTrustStatus,
                'detail' => "{$criticalSources} critical and {$warningSources} warning governance checks across source feeds.",
            ],
        ])->reject(fn (array $row): bool => $row['status'] === 'success')->values()->all();

        $statusRank = ['critical' => 3, 'warning' => 2, 'success' => 1];
        $overall = collect($situation)->pluck('status')->push($capacity['status'])->push($sourceTrustStatus)
            ->sortByDesc(fn (string $status): int => $statusRank[$status] ?? 0)->first() ?? 'success';

        $impactSummary = $impact['summary'] ?? [];

        return [
            'tool' => 'executive_brief.compose',
            'generatedAtIso' => now()->toIso8601String(),
            'status' => $overall,
            'headline' => $this->briefHeadline($overall, $situation, $pendingApprovals),
            'situation' => $situation,
            'recommendedPlan' => [
                'pendingApprovals' => $pendingApprovals,
                'draftActions' => $draftActions,
                'openRecommendations' => count($openRecommendations),
                'topRecommendations' => $openRecommendations,
            ],
            'measuredImpact' => [
                'totalInterventions' => $impactSummary['totalInterventions'] ?? 0,
                'estimatedNetBedGain' => $impactSummary['estimatedNetBedGain'] ?? 0,
                'primaryOutcomesImproved' => $impactSummary['primaryOutcomesImproved'] ?? 0,
                'primaryOutcomeCount' => $impactSummary['primaryOutcomeCount'] ?? 0,
                'confidenceLevel' => $impactSummary['confidenceLevel'] ?? 'insufficient',
                'confidenceLanguage' => $impactSummary['confidenceLanguage'] ?? 'No measured intervention outcomes are available yet.',
            ],
            'sourceLineage' => $sourceMap
                ->map(fn (array $source): array => [
                    'domain' => $source['label'] ?? $source['sourceKey'],
                    'status' => $source['status'] ?? 'info',
                    'detail' => (int) ($source['recordCount'] ?? 0) > 0 && ($source['latestObservedAtIso'] ?? null) !== null
                        ? "Last record: {$source['freshnessLabel']}"
                        : 'No records',
                ])
                ->take(8)
                ->values()
                ->all(),
            'confidenceStatement' => 'Statuses come from fixed thresholds applied to current census, ED, transport and staffing records, not from a statistical confidence estimate. Impact figures compare before and after windows and do not prove cause.',
            'sourceTables' => [
                'prod.census_snapshots', 'prod.bed_requests', 'prod.ed_visits', 'prod.transport_requests',
                'prod.staffing_plans', 'ops.recommendations', 'ops.approvals', 'ops.interventions', 'ops.source_freshness',
            ],
        ];
    }

    /** @param list<array{domain: string, status: string, detail: string}> $situation */
    private function briefHeadline(string $overall, array $situation, int $pendingApprovals): string
    {
        // The capacity risk score can raise the overall status without a row of its own.
        $domains = collect($situation)->where('status', $overall)->pluck('domain')->implode(', ') ?: 'Capacity snapshot';
        $state = match ($overall) {
            'critical' => "Critical: {$domains}.",
            'warning' => "Needs review: {$domains}.",
            default => 'No checked signal is past a warning threshold.',
        };
        $approvals = match ($pendingApprovals) {
            0 => 'No actions are pending approval.',
            1 => '1 action is pending approval.',
            default => "{$pendingApprovals} actions are pending approval.",
        };

        return "{$state} {$approvals}";
    }

    /** @return array{plans:int,gap:int,units:int,critical:bool} */
    private function staffingGap(): array
    {
        if (! Schema::hasTable('prod.staffing_plans')) {
            return ['plans' => 0, 'gap' => 0, 'units' => 0, 'critical' => false];
        }

        $row = DB::selectOne(<<<'SQL'
            SELECT
                COUNT(*) AS plans,
                COALESCE(SUM(GREATEST(required_count - GREATEST(scheduled_count, actual_count), 0)), 0) AS gap,
                COUNT(DISTINCT CASE WHEN (required_count - GREATEST(scheduled_count, actual_count)) > 0 THEN unit_id END) AS units,
                COUNT(CASE WHEN status = 'critical_gap' THEN 1 END) AS critical
            FROM prod.staffing_plans
            WHERE is_deleted = false AND shift_date = CURRENT_DATE
        SQL);

        return [
            'plans' => (int) ($row->plans ?? 0),
            'gap' => (int) ($row->gap ?? 0),
            'units' => (int) ($row->units ?? 0),
            'critical' => (int) ($row->critical ?? 0) > 0,
        ];
    }

    /** @return array<int,array<string,mixed>> */
    private function openRecommendations(): array
    {
        if (! Schema::hasTable('ops.recommendations')) {
            return [];
        }

        return DB::table('ops.recommendations')
            ->whereNotIn('status', ['completed', 'rejected', 'overridden', 'expired'])
            ->orderByRaw("CASE risk_level WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END")
            ->orderByDesc('updated_at')
            ->limit(6)
            ->get(['recommendation_type', 'title', 'risk_level', 'status'])
            ->map(fn (object $row): array => [
                'type' => $row->recommendation_type,
                'title' => $row->title,
                'riskLevel' => $row->risk_level,
                'status' => $row->status,
            ])
            ->all();
    }

    private function countRows(string $table, callable $callback): int
    {
        if (! Schema::hasTable($table)) {
            return 0;
        }

        $query = DB::table($table);
        $callback($query);

        return (int) $query->count();
    }

    /** @param array<string,mixed> $tool */
    private function authorizeTool(string $toolKey, array $tool, ?User $actor): void
    {
        if ($actor === null) {
            throw new RuntimeException("Agent tool [{$toolKey}] requires an authenticated user.");
        }

        $minimumRole = (string) ($tool['minimum_role'] ?? 'user');
        if (! $this->roleAllows((string) ($actor->role ?? 'user'), $minimumRole)) {
            throw new RuntimeException("Agent tool [{$toolKey}] requires {$minimumRole} access.");
        }
    }

    private function roleAllows(string $actual, string $minimum): bool
    {
        $rank = [
            'user' => 1,
            'admin' => 2,
            'superuser' => 3,
            'super-admin' => 3,
        ];

        return ($rank[$actual] ?? 1) >= ($rank[$minimum] ?? 1);
    }

    private function isPhiKey(string $key): bool
    {
        $normalized = strtolower($key);

        return str_contains($normalized, 'patient')
            || str_contains($normalized, 'mrn')
            || str_contains($normalized, 'ssn')
            || str_contains($normalized, 'dob')
            || str_contains($normalized, 'encounter_ref');
    }
}
