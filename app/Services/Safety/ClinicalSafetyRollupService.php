<?php

namespace App\Services\Safety;

use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Safety\SepsisBundle;
use App\Models\Unit;
use App\Services\AcuityService;
use Illuminate\Support\Facades\Schema;

/**
 * PHI-free real-time inpatient clinical safety summary embedded into the
 * Executive Cockpit snapshot (SnapshotBuilder) so leadership and command-center
 * teams see active NEWS2 red alerts, SEP-1 SLA risk, overdue nursing harm
 * bundles, missed-care staffing pressure, Condition-Help escalations, and
 * 7-day HRO Good Catches at a glance.
 */
class ClinicalSafetyRollupService
{
    public function __construct(private readonly AcuityService $acuity) {}

    /** @return array<string, mixed> */
    public function summary(): array
    {
        if (! Schema::hasTable('prod.inpatient_deterioration_events')) {
            return [
                'status' => 'normal',
                'news2RedCount' => 0,
                'sep1AtRiskCount' => 0,
                'overdueHarmBundlesCount' => 0,
                'elevatedMissedCareUnitsCount' => 0,
                'openConditionHelpCount' => 0,
                'statConditionHelpCount' => 0,
                'goodCatches7dCount' => 0,
                'asOf' => now()->toIso8601String(),
            ];
        }

        $news2RedCount = InpatientDeteriorationEvent::query()
            ->where('is_deleted', false)
            ->where('observed_at', '>=', now()->subHours(12))
            ->where(function ($q): void {
                $q->where('risk_band', 'high')
                    ->orWhere('single_param_red', true);
            })
            ->whereNotIn('rrt_status', ['resolved'])
            ->count();

        $activeSepsis = SepsisBundle::query()
            ->where('is_deleted', false)
            ->where('status', 'active')
            ->get();

        $sep1AtRiskCount = $activeSepsis->filter(function (SepsisBundle $b): bool {
            $elapsedMin = $b->time_zero_at ? $b->time_zero_at->diffInMinutes(now()) : 0;
            $missingCore = $b->lactate_drawn_at === null
                || $b->blood_cultures_at === null
                || $b->broad_spectrum_abx_at === null;

            return $missingCore && $elapsedMin >= 120;
        })->count();

        $profiles = SafetySurveillanceProfile::query()
            ->where('is_deleted', false)
            ->get();

        $overdueHarmBundlesCount = $profiles->filter(function (SafetySurveillanceProfile $p): bool {
            $foleyOverdue = $p->foley_catheter_present
                && $p->foley_inserted_at !== null
                && $p->foley_inserted_at->lte(now()->subDays(2))
                && ($p->foley_indication_reviewed_at === null || $p->foley_indication_reviewed_at->lte(now()->subHours(24)));

            $dressingOverdue = $p->central_line_present
                && $p->central_line_dressing_due_at !== null
                && $p->central_line_dressing_due_at->lte(now());

            $repositionOverdue = $p->braden_score !== null
                && $p->braden_score <= 14
                && ($p->last_repositioned_at === null || $p->last_repositioned_at->lte(now()->subMinutes((int) ($p->reposition_interval_minutes ?: 120))));

            $ligatureGap = in_array($p->suicide_risk_level, ['moderate', 'high'], true) && ! $p->ligature_safe_verified;

            $medGap = (bool) $p->high_alert_double_check_due || (bool) $p->anticoag_lab_overdue;

            return $foleyOverdue || $dressingOverdue || $repositionOverdue || $ligatureGap || $medGap;
        })->count();

        $inpatientUnits = Unit::query()
            ->where('is_deleted', false)
            ->whereIn('type', ['icu', 'step_down', 'med_surg'])
            ->get();

        $elevatedMissedCareUnitsCount = 0;
        foreach ($inpatientUnits as $unit) {
            $snap = $this->acuity->unitSafetySnapshot((int) $unit->unit_id);
            if (in_array($snap['missedCareRisk'] ?? 'low', ['elevated', 'high'], true)) {
                $elevatedMissedCareUnitsCount++;
            }
        }

        $openConditionHelp = 0;
        $statConditionHelp = 0;
        if (Schema::hasTable('prod.family_safety_escalations')) {
            $openEscs = FamilySafetyEscalation::query()->where('status', '!=', 'resolved')->get(['urgency']);
            $openConditionHelp = $openEscs->count();
            $statConditionHelp = $openEscs->where('urgency', 'condition_help_stat')->count();
        }

        $goodCatches7d = Schema::hasTable('prod.hro_safety_events')
            ? HroSafetyEvent::query()
                ->whereIn('event_type', ['good_catch', 'near_miss'])
                ->where('reported_at', '>=', now()->subDays(7))
                ->count()
            : 0;

        $status = 'normal';
        if ($statConditionHelp > 0 || $news2RedCount > 0 || $sep1AtRiskCount > 0) {
            $status = 'crit';
        } elseif ($overdueHarmBundlesCount > 0 || $elevatedMissedCareUnitsCount > 0 || $openConditionHelp > 0) {
            $status = 'warn';
        }

        return [
            'status' => $status,
            'news2RedCount' => $news2RedCount,
            'sep1AtRiskCount' => $sep1AtRiskCount,
            'overdueHarmBundlesCount' => $overdueHarmBundlesCount,
            'elevatedMissedCareUnitsCount' => $elevatedMissedCareUnitsCount,
            'openConditionHelpCount' => $openConditionHelp,
            'statConditionHelpCount' => $statConditionHelp,
            'goodCatches7dCount' => $goodCatches7d,
            'asOf' => now()->toIso8601String(),
        ];
    }
}
