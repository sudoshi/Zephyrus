<?php

namespace App\Services\Ops;

/**
 * Single governed hospital strain/risk score formula shared across
 * AgentToolRegistry, OperationsSimulationService, and operational surfaces
 * so command-center snapshots and simulations never disagree on strain math.
 */
class HospitalStrainScoreService
{
    public const WARN_THRESHOLD = 40;

    public const CRIT_THRESHOLD = 70;

    /**
     * Compute a bounded 0-100 operational strain score from live or projected
     * capacity, boarding, transport, EVS/blocked-bed, PACU, and staffing inputs.
     *
     * @param  array<string, int|float|null>  $inputs
     */
    public function score(array $inputs): int
    {
        $netBeds = (float) ($inputs['net_beds'] ?? $inputs['current_net_beds'] ?? 0);
        $edBoarders = (float) ($inputs['ed_boarders'] ?? 0);
        $transportAtRisk = (float) ($inputs['transport_at_risk'] ?? 0);
        $blockedBeds = (float) ($inputs['blocked_beds'] ?? 0);
        $dirtyOrBlockedBeds = (float) ($inputs['dirty_or_blocked_beds'] ?? 0);
        $evsAtRisk = (float) ($inputs['evs_at_risk'] ?? 0);
        $pacuHolds = (float) ($inputs['pacu_holds'] ?? 0);
        $staffingGap = (float) ($inputs['staffing_gap'] ?? 0);

        return min(100, max(0, (int) round(
            max(0, -$netBeds) * 10
            + min(20, $edBoarders) * 2
            + min(20, $transportAtRisk) * 2
            + min(20, $blockedBeds) * 1.5
            + min(20, $dirtyOrBlockedBeds) * 2
            + min(20, $evsAtRisk) * 2
            + min(10, $pacuHolds) * 3
            + min(15, $staffingGap) * 2
        )));
    }

    public function statusFor(int $score): string
    {
        return $score >= self::CRIT_THRESHOLD
            ? 'critical'
            : ($score >= self::WARN_THRESHOLD ? 'warning' : 'success');
    }

    /**
     * Evidence-derived heuristic confidence bounded in [0.55, 0.95] based on
     * observed record count and active source table breadth (replaces
     * uncalibrated hardcoded constants).
     */
    public function evidenceConfidence(int $observedCount, int $sourceTableCount = 2): float
    {
        $sampleFactor = min(1.0, max(0.0, $observedCount / 12.0));
        $sourceFactor = min(1.0, max(0.0, $sourceTableCount / 4.0));

        return round(0.55 + ($sampleFactor * 0.25) + ($sourceFactor * 0.15), 2);
    }
}
