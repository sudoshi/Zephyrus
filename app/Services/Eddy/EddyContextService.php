<?php

namespace App\Services\Eddy;

use App\Integrations\Healthcare\Services\SourceHealthDigestService;
use App\Models\User;
use App\Services\Ops\Agents\AgentToolRegistry;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Assembles the PHI-free LIVE OPERATIONS snapshot Eddy is given on every turn —
 * the process-awareness muscle. Reuses the existing AgentToolRegistry read tools
 * (capacity.snapshot, executive_brief.compose) so there is ONE source of truth
 * for the operational picture; the dashboards and Eddy read the same numbers.
 *
 * Eddy is stateless and holds no DB creds — Laravel computes this and sends it in
 * the chat envelope. Fail-open: any error yields an empty context, never a broken
 * chat. Output is aggregate-only and run through redact() as defense in depth.
 */
class EddyContextService
{
    /** Surfaces that warrant the cross-domain executive situation block. */
    private const HOUSE_WIDE_SURFACES = ['chat', 'command_center', 'improvement'];

    public function __construct(
        private readonly AgentToolRegistry $registry,
        private readonly SourceHealthDigestService $sourceHealth,
    ) {}

    /**
     * @return array<string, mixed> empty when unavailable
     */
    public function forSurface(User $user, string $surface): array
    {
        try {
            $snapshot = $this->registry->call('capacity.snapshot', [], $user);
        } catch (\Throwable $e) {
            Log::info('eddy.context.capacity_unavailable', ['error' => $e->getMessage()]);

            return [];
        }

        $summary = $snapshot['summary'] ?? [];
        $integrationHealth = $this->integrationSourceHealth();
        $surfaceDetail = $this->surfaceDetail($user, $surface);
        $sources = $this->buildSourceBadges($summary, $integrationHealth, $surfaceDetail);

        $context = [
            'generated_at' => $snapshot['generatedAtIso'] ?? null,
            'overall_status' => $snapshot['status'] ?? 'success',
            'capacity' => [
                'staffed_beds' => $summary['staffedBeds'] ?? null,
                'occupied_beds' => $summary['occupiedBeds'] ?? null,
                'available_beds' => $summary['availableBeds'] ?? null,
                'blocked_beds' => $summary['blockedBeds'] ?? null,
                'pending_admits' => $summary['pendingAdmits'] ?? null,
                'ed_boarders' => $summary['edBoarders'] ?? null,
                'transport_at_risk' => $summary['transportAtRisk'] ?? null,
                'net_beds' => $summary['netBeds'] ?? null,
                'risk_score' => $summary['riskScore'] ?? null,
            ],
            'source_freshness' => [
                'census_lag_minutes' => $summary['censusLagMinutes'] ?? null,
                'status' => $summary['sourceFreshnessStatus'] ?? 'warning',
            ],
            // INT-OBS 6: contributing integration source health so Eddy never
            // reasons over a silently stale/synthetic feed as if it were live.
            'integration_source_health' => $integrationHealth,
            'sources' => $sources,
            'surface_detail' => $surfaceDetail,
            'findings' => array_map(
                static fn (array $f): array => [
                    'key' => $f['key'] ?? '',
                    'status' => $f['status'] ?? 'info',
                    'detail' => $f['detail'] ?? '',
                ],
                $snapshot['findings'] ?? [],
            ),
        ];

        if (in_array($surface, self::HOUSE_WIDE_SURFACES, true)) {
            $context = array_merge($context, $this->houseWide($user));
        }

        return (array) $this->registry->redact($context);
    }

    /**
     * Bounded, PHI-free surface-specific aggregate slice so Eddy sees domain-
     * relevant telemetry beyond the house-wide capacity totals. Fail-open.
     *
     * @return array<string, mixed>
     */
    private function surfaceDetail(User $user, string $surface): array
    {
        $detail = ['surface' => $surface];

        try {
            if (in_array($surface, ['rtdc', 'improvement', 'command_center'], true) && Schema::hasTable('prod.barriers')) {
                $detail['open_barriers'] = (int) DB::table('prod.barriers')
                    ->whereNull('resolved_at')
                    ->count();
            }

            if ($surface === 'ed' && Schema::hasTable('prod.ed_visits')) {
                $detail['active_ed_visits'] = (int) DB::table('prod.ed_visits')
                    ->whereNull('departed_at')
                    ->where('is_deleted', false)
                    ->count();
            }

            if ($surface === 'transport' && Schema::hasTable('prod.transport_requests')) {
                $detail['active_transport_requests'] = (int) DB::table('prod.transport_requests')
                    ->whereNotIn('status', ['completed', 'cancelled'])
                    ->where('is_deleted', false)
                    ->count();
            }

            if (in_array($surface, ['command_center', 'improvement'], true) || $user->hasRole(['super-admin', 'admin'])) {
                $dq = $this->registry->call('data_quality.summary', [], $user);
                if (is_array($dq)) {
                    $detail['data_quality_status'] = $dq['status'] ?? $dq['overallStatus'] ?? 'unknown';
                }
            }
        } catch (\Throwable $e) {
            Log::info('eddy.context.surface_detail_partial', ['surface' => $surface, 'error' => $e->getMessage()]);
            $detail['partial'] = true;
        }

        return $detail;
    }

    /**
     * Compact source-provenance pills surfaced inline on Eddy replies (Glance pattern).
     *
     * @param  array<string, mixed>  $summary
     * @param  array<string, mixed>  $integrationHealth
     * @param  array<string, mixed>  $surfaceDetail
     * @return array<int, array{label:string, status:string, detail?:string}>
     */
    private function buildSourceBadges(array $summary, array $integrationHealth, array $surfaceDetail): array
    {
        $badges = [];

        $lag = $summary['censusLagMinutes'] ?? null;
        if ($lag === null) {
            $badges[] = ['label' => 'Census', 'status' => 'stale', 'detail' => 'no timestamp'];
        } elseif ((int) $lag > 60) {
            $badges[] = ['label' => 'Census', 'status' => 'stale', 'detail' => "{$lag}m old"];
        } else {
            $badges[] = ['label' => 'Census', 'status' => 'live', 'detail' => "{$lag}m ago"];
        }

        $syntheticCount = (int) ($integrationHealth['synthetic_source_count'] ?? 0);
        $liveCount = (int) ($integrationHealth['live_source_count'] ?? 0);
        if ($integrationHealth['overall_status'] === 'unknown') {
            $badges[] = ['label' => 'Feeds', 'status' => 'unavailable', 'detail' => 'digest unavailable'];
        } elseif ($syntheticCount > 0 && $liveCount === 0) {
            $badges[] = ['label' => 'Feeds', 'status' => 'simulated', 'detail' => "{$syntheticCount} synthetic"];
        } elseif (($integrationHealth['any_degraded'] ?? false) || ($integrationHealth['any_stale'] ?? false)) {
            $badges[] = ['label' => 'Feeds', 'status' => 'stale', 'detail' => (string) $integrationHealth['overall_status']];
        } else {
            $badges[] = ['label' => 'Feeds', 'status' => 'live', 'detail' => "{$liveCount} live"];
        }

        if (($surfaceDetail['partial'] ?? false) === true) {
            $badges[] = ['label' => strtoupper((string) ($surfaceDetail['surface'] ?? 'surface')), 'status' => 'unavailable', 'detail' => 'partial'];
        }

        return $badges;
    }

    /**
     * A compact, PHI-free integration-source-health block for the chat envelope.
     * Fail-open like the rest of the context.
     *
     * @return array<string, mixed>
     */
    private function integrationSourceHealth(): array
    {
        try {
            $digest = $this->sourceHealth->digest();
        } catch (\Throwable $e) {
            Log::info('eddy.context.source_health_unavailable', ['error' => $e->getMessage()]);

            return ['overall_status' => 'unknown', 'any_stale' => null, 'any_degraded' => null, 'live_source_count' => null, 'synthetic_source_count' => null, 'sources' => []];
        }

        return [
            'overall_status' => $digest['overallStatus'],
            'any_stale' => $digest['anyStale'],
            'any_degraded' => $digest['anyDegraded'],
            'live_source_count' => $digest['liveSourceCount'],
            'synthetic_source_count' => $digest['syntheticSourceCount'],
            'sources' => array_map(static fn (array $s): array => [
                'source_key' => $s['sourceKey'],
                'system_class' => $s['systemClass'],
                'mode' => $s['mode'],
                'status' => $s['status'],
                'stale' => $s['stale'],
            ], $digest['sources']),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function houseWide(User $user): array
    {
        try {
            $brief = $this->registry->call('executive_brief.compose', [], $user);
        } catch (\Throwable $e) {
            return [];
        }

        $plan = $brief['recommendedPlan'] ?? [];

        return [
            'headline' => $brief['headline'] ?? null,
            'situation' => array_map(
                static fn (array $s): array => [
                    'domain' => $s['domain'] ?? '',
                    'status' => $s['status'] ?? 'info',
                    'detail' => $s['detail'] ?? '',
                ],
                $brief['situation'] ?? [],
            ),
            'governance' => [
                'pending_approvals' => $plan['pendingApprovals'] ?? 0,
                'draft_actions' => $plan['draftActions'] ?? 0,
                'open_recommendations' => $plan['openRecommendations'] ?? 0,
            ],
        ];
    }
}
