<?php

namespace App\Services\Safety;

use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Unit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Live Unit Nursing-Sensitive Harm Prevention Service (Phase 3b).
 *
 * Surfaces actionable, mid-shift NDNQI / Joint Commission NPG prevention
 * gaps across 6 inpatient harm domains before harm occurs:
 *   1. CAUTI (indwelling Foley catheter days & daily nurse-driven removal check)
 *   2. CLABSI (central line days, dressing expiration, 24h CHG bath adherence)
 *   3. Falls with Injury (Morse/JHFRAT high-risk, sedating meds, alarm & sitter)
 *   4. HAPI / Pressure Injury (Braden <= 14, 2-hour turn clock, skin assessment)
 *   5. Suicide / Behavioral Safety (C-SSRS risk, ligature-safe room, 1:1 watch)
 *   6. High-Alert Medications & Med Rec (ISMP double-checks, anticoag labs, BCMA)
 */
class HarmPreventionService
{
    /** @return array<string, mixed> */
    public function board(?int $unitId = null): array
    {
        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation', 'type']);

        $query = SafetySurveillanceProfile::query()
            ->active()
            ->with(['unit:unit_id,name,abbreviation', 'bed:bed_id,label']);

        if ($unitId !== null) {
            $query->where('unit_id', $unitId);
        }

        $profiles = $query->orderBy('unit_id')->orderBy('patient_ref')->get();

        $rows = $profiles->map(fn (SafetySurveillanceProfile $p): array => $this->evaluateProfile($p))
            ->sortByDesc(fn (array $row): int => ($row['criticalCount'] * 100) + ($row['warningCount'] * 10) + $row['riskScore'])
            ->values();

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'selectedUnitId' => $unitId,
            'units' => $units->map(fn (Unit $u): array => [
                'unitId' => $u->unit_id,
                'name' => $u->name,
                'abbreviation' => $u->abbreviation,
                'type' => $u->type,
            ])->all(),
            'summary' => [
                'monitoredPatients' => $rows->count(),
                'patientsWithCriticalGaps' => $rows->where('criticalCount', '>', 0)->count(),
                'cautiAtRisk' => $rows->where('domains.cauti.status', '!=', 'ok')->count(),
                'clabsiAtRisk' => $rows->where('domains.clabsi.status', '!=', 'ok')->count(),
                'fallsAtRisk' => $rows->where('domains.falls.status', '!=', 'ok')->count(),
                'hapiAtRisk' => $rows->where('domains.hapi.status', '!=', 'ok')->count(),
                'suicideWatchActive' => $rows->where('domains.suicide.active', true)->count(),
                'highAlertMedGaps' => $rows->where('domains.medications.status', '!=', 'ok')->count(),
            ],
            'patients' => $rows->all(),
        ];
    }

    /** @param array<string, mixed> $attributes */
    public function upsertProfile(array $attributes, ?int $userId = null): array
    {
        $profile = SafetySurveillanceProfile::query()->updateOrCreate(
            ['patient_ref' => $attributes['patient_ref'], 'unit_id' => $attributes['unit_id'], 'is_deleted' => false],
            array_merge($attributes, [
                'profile_uuid' => $attributes['profile_uuid'] ?? (string) Str::uuid(),
                'updated_by_user_id' => $userId,
            ]),
        );

        return $this->evaluateProfile($profile->load(['unit:unit_id,name,abbreviation', 'bed:bed_id,label']));
    }

    /**
     * Record a real-time bedside nursing prevention action on a surveillance profile.
     */
    public function recordAction(SafetySurveillanceProfile $profile, string $action, ?int $userId = null): array
    {
        $now = now();

        match ($action) {
            'foley_indication_reviewed' => $profile->foley_indication_reviewed_at = $now,
            'foley_removed' => (function () use ($profile): void {
                $profile->foley_catheter_present = false;
                $profile->foley_removal_eligible = false;
            })(),
            'central_line_dressing_changed' => $profile->central_line_dressing_due_at = $now->copy()->addDays(7),
            'chg_bath_completed' => $profile->chg_bath_completed_at = $now,
            'reposition_completed' => $profile->last_repositioned_at = $now,
            'skin_assessment_completed' => $profile->skin_assessment_at = $now,
            'bed_alarm_verified' => $profile->bed_alarm_active = true,
            'sitter_assigned' => $profile->sitter_assigned = true,
            'ligature_safe_verified' => $profile->ligature_safe_verified = true,
            'continuous_observation_started' => $profile->continuous_observation = true,
            'high_alert_double_checked' => $profile->high_alert_double_check_due = false,
            'anticoag_lab_verified' => $profile->anticoag_lab_overdue = false,
            'admission_med_rec_completed' => $profile->admission_med_rec_completed = true,
            'discharge_med_rec_completed' => $profile->discharge_med_rec_completed = true,
            default => throw new \InvalidArgumentException("Unknown harm-prevention action: {$action}"),
        };

        $profile->updated_by_user_id = $userId;
        $profile->save();

        return $this->evaluateProfile($profile->fresh()->load(['unit:unit_id,name,abbreviation', 'bed:bed_id,label']));
    }

    /** @return array<string, mixed> */
    public function evaluateProfile(SafetySurveillanceProfile $p): array
    {
        $now = Carbon::now();

        // 1. CAUTI
        $foleyDays = $p->foley_catheter_present && $p->foley_inserted_at !== null
            ? (int) floor($p->foley_inserted_at->diffInHours($now) / 24)
            : 0;
        $foleyReviewOverdue = $p->foley_catheter_present && (
            $p->foley_indication_reviewed_at === null || $p->foley_indication_reviewed_at->lt($now->copy()->subHours(24))
        );
        $cautiFlags = [];
        if ($p->foley_catheter_present && $p->foley_removal_eligible) {
            $cautiFlags[] = 'Removal-eligible Foley still indwelling';
        }
        if ($p->foley_catheter_present && $foleyDays >= 2) {
            $cautiFlags[] = "Foley day {$foleyDays}";
        }
        if ($foleyReviewOverdue) {
            $cautiFlags[] = '24h indication review overdue';
        }
        $cautiStatus = ! $p->foley_catheter_present ? 'ok' : (
            ($p->foley_removal_eligible || $foleyDays >= 4) ? 'critical' : ($cautiFlags !== [] ? 'warning' : 'ok')
        );

        // 2. CLABSI
        $clDays = $p->central_line_present && $p->central_line_inserted_at !== null
            ? (int) floor($p->central_line_inserted_at->diffInHours($now) / 24)
            : 0;
        $dressingOverdue = $p->central_line_present && $p->central_line_dressing_due_at !== null && $p->central_line_dressing_due_at->lt($now);
        $chgOverdue = $p->central_line_present && (
            $p->chg_bath_completed_at === null || $p->chg_bath_completed_at->lt($now->copy()->subHours(24))
        );
        $clabsiFlags = [];
        if ($dressingOverdue) {
            $clabsiFlags[] = 'Central line dressing overdue';
        }
        if ($chgOverdue) {
            $clabsiFlags[] = 'Daily CHG bath overdue';
        }
        if ($p->central_line_present && $clDays >= 5) {
            $clabsiFlags[] = "Central line day {$clDays}";
        }
        $clabsiStatus = ! $p->central_line_present ? 'ok' : (
            $dressingOverdue ? 'critical' : ($clabsiFlags !== [] ? 'warning' : 'ok')
        );

        // 3. Falls
        $highFall = $p->fall_risk_level === 'high' || ($p->fall_risk_score !== null && $p->fall_risk_score >= 45);
        $fallFlags = [];
        if ($highFall && ! $p->bed_alarm_active) {
            $fallFlags[] = 'High fall risk without active bed alarm';
        }
        if ($highFall && $p->sedating_med_flag && ! $p->sitter_assigned) {
            $fallFlags[] = 'Sedating meds on high fall-risk patient (no sitter)';
        }
        $fallsStatus = ($highFall && ! $p->bed_alarm_active) ? 'critical' : ($fallFlags !== [] ? 'warning' : 'ok');

        // 4. HAPI (Pressure Injury)
        $highHapi = $p->braden_score !== null && $p->braden_score <= 14;
        $turnMinutes = max(60, (int) $p->reposition_interval_minutes);
        $turnOverdueMinutes = null;
        if ($highHapi) {
            $turnOverdueMinutes = $p->last_repositioned_at === null
                ? $turnMinutes
                : (int) max(0, $p->last_repositioned_at->diffInMinutes($now) - $turnMinutes);
        }
        $hapiFlags = [];
        if ($highHapi && ($p->last_repositioned_at === null || $turnOverdueMinutes > 0)) {
            $hapiFlags[] = $p->last_repositioned_at === null
                ? 'Initial repositioning not documented'
                : "Turn clock overdue by {$turnOverdueMinutes}m";
        }
        if ($highHapi && ($p->skin_assessment_at === null || $p->skin_assessment_at->lt($now->copy()->subHours(12)))) {
            $hapiFlags[] = 'Shift skin assessment due';
        }
        $hapiStatus = ($highHapi && $turnOverdueMinutes !== null && $turnOverdueMinutes >= 30) ? 'critical' : ($hapiFlags !== [] ? 'warning' : 'ok');

        // 5. Suicide / Behavioral Safety
        $suicideActive = in_array($p->suicide_risk_level, ['moderate', 'high'], true);
        $suicideFlags = [];
        if ($suicideActive && ! $p->ligature_safe_verified) {
            $suicideFlags[] = 'Ligature-safe room check NOT verified';
        }
        if ($p->suicide_risk_level === 'high' && ! $p->continuous_observation) {
            $suicideFlags[] = 'High suicide risk without 1:1 continuous observation';
        }
        $suicideStatus = $suicideFlags !== [] ? 'critical' : ($suicideActive ? 'warning' : 'ok');

        // 6. High-Alert Medications & Med Rec
        $medFlags = [];
        if ($p->high_alert_double_check_due) {
            $medFlags[] = 'Independent RN double-check due';
        }
        if ($p->anticoag_lab_overdue) {
            $medFlags[] = 'Anticoagulation monitoring lab overdue';
        }
        if (! $p->admission_med_rec_completed) {
            $medFlags[] = 'Admission med reconciliation incomplete';
        }
        if ($p->bcma_compliance_pct !== null && $p->bcma_compliance_pct < 95.0) {
            $medFlags[] = sprintf('BCMA %.1f%% (<95%% target)', $p->bcma_compliance_pct);
        }
        $medStatus = ($p->high_alert_double_check_due || $p->anticoag_lab_overdue)
            ? 'critical'
            : ($medFlags !== [] ? 'warning' : 'ok');

        $domains = [
            'cauti' => [
                'status' => $cautiStatus,
                'foleyPresent' => $p->foley_catheter_present,
                'foleyDays' => $foleyDays,
                'removalEligible' => $p->foley_removal_eligible,
                'flags' => $cautiFlags,
            ],
            'clabsi' => [
                'status' => $clabsiStatus,
                'centralLinePresent' => $p->central_line_present,
                'lineDays' => $clDays,
                'dressingOverdue' => $dressingOverdue,
                'chgOverdue' => $chgOverdue,
                'flags' => $clabsiFlags,
            ],
            'falls' => [
                'status' => $fallsStatus,
                'score' => $p->fall_risk_score,
                'level' => $p->fall_risk_level,
                'bedAlarmActive' => $p->bed_alarm_active,
                'sitterAssigned' => $p->sitter_assigned,
                'sedatingMedFlag' => $p->sedating_med_flag,
                'flags' => $fallFlags,
            ],
            'hapi' => [
                'status' => $hapiStatus,
                'bradenScore' => $p->braden_score,
                'turnOverdueMinutes' => $turnOverdueMinutes,
                'lastRepositionedAt' => $p->last_repositioned_at?->toIso8601String(),
                'flags' => $hapiFlags,
            ],
            'suicide' => [
                'status' => $suicideStatus,
                'active' => $suicideActive,
                'level' => $p->suicide_risk_level,
                'ligatureSafeVerified' => $p->ligature_safe_verified,
                'continuousObservation' => $p->continuous_observation,
                'flags' => $suicideFlags,
            ],
            'medications' => [
                'status' => $medStatus,
                'highAlertClasses' => $p->high_alert_med_classes ?? [],
                'doubleCheckDue' => $p->high_alert_double_check_due,
                'anticoagLabOverdue' => $p->anticoag_lab_overdue,
                'bcmaCompliancePct' => $p->bcma_compliance_pct,
                'admissionMedRecCompleted' => $p->admission_med_rec_completed,
                'dischargeMedRecCompleted' => $p->discharge_med_rec_completed,
                'flags' => $medFlags,
            ],
        ];

        $criticalCount = collect($domains)->where('status', 'critical')->count();
        $warningCount = collect($domains)->where('status', 'warning')->count();

        return [
            'profileUuid' => $p->profile_uuid,
            'patientRef' => $p->patient_ref,
            'unitId' => $p->unit_id,
            'unitName' => $p->unit?->name,
            'unitAbbreviation' => $p->unit?->abbreviation,
            'bedLabel' => $p->bed?->label,
            'criticalCount' => $criticalCount,
            'warningCount' => $warningCount,
            'riskScore' => ($criticalCount * 25) + ($warningCount * 10),
            'domains' => $domains,
            'updatedAt' => $p->updated_at?->toIso8601String(),
        ];
    }
}
