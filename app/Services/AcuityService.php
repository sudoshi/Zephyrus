<?php

namespace App\Services;

use App\Models\Encounter;
use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Unit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Acuity-adjusted nursing capacity & skill-mix engine (Phase 3c v2).
 *
 * Capacity to admit is gated on nurse-safety-to-accept, never empty physical
 * beds alone. When today's unit shift staffing plan exists in
 * `prod.staffing_plans`, the workload budget derives from actual on-duty RN
 * staffing × unit ratio floor + virtual RN relief − sitter diversion, and
 * patient load incorporates clinical safety acuity modifiers (continuous
 * observation, high fall risk, central line/Foley burden). When no live
 * staffing plan is recorded for a unit, it falls back deterministically to
 * `unit->staffed_bed_count`.
 */
class AcuityService
{
    private const TIER_WEIGHTS = [1 => 1.0, 2 => 1.3, 3 => 1.7, 4 => 2.2];

    public function tierWeight(int $tier): float
    {
        return self::TIER_WEIGHTS[$tier] ?? 1.0;
    }

    /**
     * The number of additional standard (tier-1) patients a unit can safely admit right now.
     */
    public function adjustedCapacity(int $unitId): int
    {
        $remaining = $this->remainingWorkload($unitId);

        return max(0, (int) floor($remaining / $this->tierWeight(1)));
    }

    /**
     * Remaining nursing workload budget (in tier-1-equivalent units) on a unit.
     */
    public function remainingWorkload(int $unitId): float
    {
        $snapshot = $this->unitSafetySnapshot($unitId);

        return $snapshot['remainingWorkload'];
    }

    /**
     * Can the unit safely accept one more patient at the given acuity tier
     * without exceeding its nursing workload budget? (Nurse-safety-to-accept.)
     */
    public function canAccept(int $unitId, int $acuityTier): bool
    {
        return $this->remainingWorkload($unitId) >= $this->tierWeight($acuityTier);
    }

    /**
     * Rich acuity, skill-mix, virtual-nursing, and missed-nursing-care risk
     * snapshot for Staffing Office, Bed Placement, and HRO Huddles.
     *
     * @return array<string, mixed>
     */
    public function unitSafetySnapshot(int $unitId): array
    {
        $unit = Unit::findOrFail($unitId);
        $activeEncounters = Encounter::active()->where('unit_id', $unitId)->get();
        $patientCount = $activeEncounters->count();

        $baseAcuityLoad = (float) $activeEncounters->sum(
            fn (Encounter $e): float => $this->tierWeight((int) $e->acuity_tier),
        );

        $safetyModifier = $this->safetyAcuityModifier($unitId);
        $totalWorkload = round($baseAcuityLoad + $safetyModifier, 2);

        $staffing = $this->liveUnitStaffing($unit);
        $workloadBudget = $staffing['workloadBudget'];
        $remaining = round($workloadBudget - $totalWorkload, 2);

        $utilizationRatio = $workloadBudget > 0 ? $totalWorkload / $workloadBudget : ($totalWorkload > 0 ? 1.5 : 0.0);
        $missedCareRisk = match (true) {
            $remaining < 0 || $utilizationRatio >= 1.05 || ($staffing['rnSkillMixPct'] !== null && $staffing['rnSkillMixPct'] < 60.0) => 'high',
            $utilizationRatio >= 0.88 || $staffing['openRnGap'] > 0 => 'elevated',
            default => 'low',
        };

        return [
            'unitId' => $unit->unit_id,
            'unitName' => $unit->name,
            'unitAbbreviation' => $unit->abbreviation,
            'activePatients' => $patientCount,
            'staffedBedCount' => (int) $unit->staffed_bed_count,
            'ratioFloor' => (int) ($unit->ratio_floor ?: 4),
            'staffingSource' => $staffing['source'],
            'actualRns' => $staffing['actualRns'],
            'requiredRns' => $staffing['requiredRns'],
            'actualSupportStaff' => $staffing['actualSupportStaff'],
            'virtualRns' => $staffing['virtualRns'],
            'rnSkillMixPct' => $staffing['rnSkillMixPct'],
            'effectiveRnToPatientRatio' => ($staffing['actualRns'] ?? 0) > 0 && $patientCount > 0
                ? round($patientCount / $staffing['actualRns'], 2)
                : null,
            'baseAcuityLoad' => round($baseAcuityLoad, 2),
            'safetyAcuityModifier' => round($safetyModifier, 2),
            'totalWorkload' => $totalWorkload,
            'workloadBudget' => round($workloadBudget, 2),
            'remainingWorkload' => $remaining,
            'nurseSafetyToAccept' => $remaining >= $this->tierWeight(1),
            'missedCareRisk' => $missedCareRisk,
        ];
    }

    /** @return array{source:string,workloadBudget:float,actualRns:?int,requiredRns:?int,actualSupportStaff:int,virtualRns:int,rnSkillMixPct:?float,openRnGap:int} */
    private function liveUnitStaffing(Unit $unit): array
    {
        $fallback = [
            'source' => 'staffed_bed_fallback',
            'workloadBudget' => (float) $unit->staffed_bed_count,
            'actualRns' => null,
            'requiredRns' => null,
            'actualSupportStaff' => 0,
            'virtualRns' => 0,
            'rnSkillMixPct' => null,
            'openRnGap' => 0,
        ];

        if (! Schema::hasTable('prod.staffing_plans')) {
            return $fallback;
        }

        $shift = $this->currentShift();
        $rows = DB::table('prod.staffing_plans')
            ->where('unit_id', $unit->unit_id)
            ->where('is_deleted', false)
            ->where('shift_date', Carbon::today()->toDateString())
            ->where('shift', $shift)
            ->get(['role', 'required_count', 'actual_count', 'scheduled_count', 'ratio_target']);

        if ($rows->isEmpty()) {
            return $fallback;
        }

        $actualRns = 0;
        $requiredRns = 0;
        $supportStaff = 0;
        $virtualRns = 0;
        $ratioTarget = null;

        foreach ($rows as $row) {
            $role = strtolower((string) $row->role);
            $actual = (int) ($row->actual_count ?: $row->scheduled_count);
            $required = (int) $row->required_count;

            if (in_array($role, ['rn', 'registered_nurse', 'bedside_nurse', 'icu_rn', 'ed_nurse'], true)) {
                $actualRns += $actual;
                $requiredRns += $required;
                if ($row->ratio_target !== null && (float) $row->ratio_target > 0) {
                    $ratioTarget = (float) $row->ratio_target;
                }
            } elseif (in_array($role, ['virtual_rn', 'vdn', 'virtual_nurse'], true)) {
                $virtualRns += $actual;
            } elseif (in_array($role, ['lpn', 'lvn', 'cna', 'tech', 'uap', 'pca'], true)) {
                $supportStaff += $actual;
            }
        }

        if ($actualRns === 0 && $requiredRns === 0) {
            return $fallback;
        }

        $ratio = $ratioTarget ?? max(1.0, (float) ($unit->ratio_floor ?: 4));
        // Virtual RNs absorb ~0.6 standard-patient equivalents of intake/discharge/education workload.
        $rnCapacity = ($actualRns * $ratio) + ($virtualRns * 0.6);
        $totalLicensedAndSupport = $actualRns + $supportStaff;
        $skillMixPct = $totalLicensedAndSupport > 0
            ? round(($actualRns / $totalLicensedAndSupport) * 100.0, 1)
            : null;

        return [
            'source' => 'live_staffing_plan',
            'workloadBudget' => min((float) $unit->staffed_bed_count * 1.25, $rnCapacity),
            'actualRns' => $actualRns,
            'requiredRns' => $requiredRns,
            'actualSupportStaff' => $supportStaff,
            'virtualRns' => $virtualRns,
            'rnSkillMixPct' => $skillMixPct,
            'openRnGap' => max(0, $requiredRns - $actualRns),
        ];
    }

    private function safetyAcuityModifier(int $unitId): float
    {
        if (! Schema::hasTable('prod.safety_surveillance_profiles')) {
            return 0.0;
        }

        $profiles = SafetySurveillanceProfile::query()
            ->active()
            ->where('unit_id', $unitId)
            ->get([
                'continuous_observation',
                'suicide_risk_level',
                'fall_risk_level',
                'central_line_present',
                'foley_catheter_present',
                'high_alert_double_check_due',
            ]);

        $modifier = 0.0;
        foreach ($profiles as $p) {
            if ($p->continuous_observation || $p->suicide_risk_level === 'high') {
                $modifier += 0.8;
            }
            if ($p->fall_risk_level === 'high') {
                $modifier += 0.2;
            }
            if ($p->central_line_present || $p->foley_catheter_present) {
                $modifier += 0.15;
            }
            if ($p->high_alert_double_check_due) {
                $modifier += 0.15;
            }
        }

        return $modifier;
    }

    private function currentShift(): string
    {
        $hour = now()->hour;

        return match (true) {
            $hour >= 7 && $hour < 15 => 'day',
            $hour >= 15 && $hour < 23 => 'evening',
            default => 'night',
        };
    }
}
