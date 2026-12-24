<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cockpit\CockpitAlert;
use App\Models\Ops\MetricDefinition;
use App\Services\Audit\UserAuditRecorder;
use App\Services\Cockpit\AlertEngine;
use App\Services\Cockpit\DrillBuilder;
use App\Services\Cockpit\ScopedFaceBuilder;
use App\Services\Cockpit\SnapshotBuilder;
use App\Services\Governance\CockpitThresholdPolicyService;
use App\Support\Cockpit\CockpitScopeResolver;
use App\Support\Hospital\HospitalManifest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Zephyrus 2.0 P1 cockpit serving API. /snapshot is a cached read of the
 * single replaced cockpit_snapshots row (ETag/304-aware) — never a query
 * storm; the per-minute RefreshCockpitSnapshot job keeps it warm. The
 * kpi-definitions endpoints back the P8 admin threshold editor.
 */
class CockpitController extends Controller
{
    public function __construct(
        private readonly SnapshotBuilder $builder,
        private readonly HospitalManifest $manifest,
        private readonly UserAuditRecorder $audit,
    ) {}

    public function snapshot(Request $request): JsonResponse|Response
    {
        $facilityKey = $this->manifest->facilityCode();

        // current() resolves cache → fresh row → inline refresh, covering both
        // the cold start (fresh deploy) and a dead scheduler (P2: staleness is
        // bounded at SERVE_MAX_AGE_SECONDS even with no cron installed).
        $payload = $this->builder->current($facilityKey);

        // asOf is constant per built payload, so it is the correct 304 pivot —
        // the ETag changes exactly when the numbers can have changed.
        $etag = '"'.sha1($facilityKey.'|'.(string) ($payload['asOf'] ?? '')).'"';

        if ($request->headers->get('If-None-Match') === $etag) {
            return response('', 304)->withHeaders(['ETag' => $etag]);
        }

        return response()->json($payload)
            ->withHeaders(['ETag' => $etag, 'Cache-Control' => 'private, no-cache']);
    }

    /**
     * Per-domain drill payload (spec §3.3, §6.4 Cell grammar). 404 for an
     * unknown domain or one hidden by COCKPIT_HIDE_DEMO_DOMAINS (D5).
     */
    public function drill(string $domain, DrillBuilder $drills): JsonResponse
    {
        $payload = $drills->build($domain);

        if ($payload === null) {
            return response()->json(['message' => 'Unknown cockpit domain'], 404);
        }

        return response()->json($payload)
            ->withHeaders(['Cache-Control' => 'private, no-cache']);
    }

    /**
     * The active mount scope + the catalog of scopes this user may mount (P8 WS-1).
     * `?scope=` names the mount ('unit:MICU' | 'service_line:critical_care' |
     * 'department:ed' | 'house'); absent/unknown resolves to the user's primary unit
     * assignment, else house. Backs the mount picker and the scope-aware faces (WS-2).
     */
    public function scopes(Request $request, CockpitScopeResolver $resolver): JsonResponse
    {
        $user = $request->user();
        $scope = $request->query('scope');
        $active = $resolver->resolve(is_string($scope) ? $scope : null, $user);

        // The full catalog: every authenticated user may mount any altitude (scoped
        // faces are house-wide occupancy, no PHI — CMIO ruling 2026-07-05). The
        // `assigned` flag lets the picker foreground "my units" without hiding others.
        return response()->json([
            'active' => $active->toArray(),
            'catalog' => $resolver->catalog($user),
        ])->withHeaders(['Cache-Control' => 'private, no-cache']);
    }

    /**
     * The altitude-appropriate face for a mount (P8 WS-2). `?scope=` resolves as
     * in scopes(); the payload is the same {title, kpis[], tables[]} drill grammar
     * so React renders every altitude with the existing primitives. house →
     * 'render' => 'grid' (the frontend keeps the DomainGrid); department reuses the
     * domain drill; unit / service_line render live-census faces.
     */
    public function face(Request $request, CockpitScopeResolver $resolver, ScopedFaceBuilder $faces): JsonResponse
    {
        $scope = $request->query('scope');
        $resolved = $resolver->resolve(is_string($scope) ? $scope : null, $request->user());

        // No mount gate: a scoped face is per-unit bed OCCUPANCY (counts, no patient
        // identity) — the same house-wide situational-awareness data already served
        // by the /snapshot heat strip and the /drill descent (plan §A0; CMIO ruling
        // 2026-07-05). Patient identity stays gated at A2P by EnforceFlowLens; ?scope=
        // is a relevance default (you land on your unit), not a confidentiality wall.
        return response()->json($faces->build($resolved))
            ->withHeaders(['Cache-Control' => 'private, no-cache']);
    }

    /**
     * HFE audit Phase 1 — acknowledge an open alert: records who saw it and
     * when. The alert stays in the ticker (suppression would lie); the ack is
     * cleared server-side if the condition escalates warn→crit.
     */
    public function acknowledgeAlert(Request $request, int $alertId): JsonResponse
    {
        $row = CockpitAlert::query()
            ->whereKey($alertId)
            ->where('facility_key', $this->manifest->facilityCode())
            ->whereNull('cleared_at')
            ->where('status', '!=', AlertEngine::STATUS_PENDING)
            ->first();

        if ($row === null) {
            return response()->json(['message' => 'Alert is not open.'], 404);
        }

        // Idempotent: a second ack keeps the FIRST owner — the point is
        // accountability, not last-writer-wins.
        if ($row->acknowledged_at === null) {
            $user = $request->user();
            $row->update([
                'acknowledged_at' => now(),
                'acknowledged_by' => $user?->getAuthIdentifier(),
                'acknowledged_by_name' => (string) ($user?->name ?? 'unknown'),
            ]);
        }

        return response()->json([
            'id' => (int) $row->cockpit_alert_id,
            'acknowledgedAt' => $row->acknowledged_at?->toIso8601String(),
            'acknowledgedBy' => $row->acknowledged_by_name,
        ]);
    }

    public function kpiDefinitions(): JsonResponse
    {
        $definitions = MetricDefinition::query()
            ->orderBy('metric_key')
            ->get()
            ->map(fn (MetricDefinition $def): array => [
                'key' => $def->metric_key,
                'label' => $def->label,
                'domain' => $def->domain,
                'unit' => $def->unit,
                'direction' => $def->direction,
                'target' => $def->target_value !== null ? (float) $def->target_value : null,
                'edges' => $def->edges(),
                'refreshSecs' => $def->refresh_secs,
                'alertTemplate' => $def->alert_template,
                'facilityKey' => $def->facility_key,
                'isActive' => (bool) ($def->is_active ?? true),
            ]);

        return response()->json(['definitions' => $definitions]);
    }

    /**
     * Retired direct-mutation endpoint (DEF-05 governance hardening).
     *
     * Cockpit threshold edits must pass through the dual-controlled, step-up
     * authenticated GovernedChangeService workflow at
     * `/admin/cockpit/thresholds/{metricKey}/changes`. Direct single-admin
     * mutation is closed so band-edge changes cannot bypass independent review.
     */
    public function updateKpiDefinition(
        Request $request,
        string $metricKey,
        CockpitThresholdPolicyService $thresholdPolicy,
    ): JsonResponse {
        unset($thresholdPolicy);

        $this->audit->bestEffort('administration.cockpit_threshold.direct_update_blocked', 'administration', 'denied', [
            'request' => $request,
            'target_type' => 'cockpit_metric',
            'target_id' => $metricKey,
            'reason' => 'governed_change_workflow_required',
        ]);

        return response()->json([
            'error' => [
                'code' => 'governed_change_required',
                'message' => 'Direct KPI threshold updates are disabled. Submit a governed change request via /admin/cockpit/thresholds.',
                'governed_url' => route('admin.cockpit.thresholds'),
            ],
        ], 410);
    }
}
