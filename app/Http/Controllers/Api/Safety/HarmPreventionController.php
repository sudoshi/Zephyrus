<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Unit;
use App\Services\Safety\HarmPreventionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class HarmPreventionController extends Controller
{
    public function __construct(private readonly HarmPreventionService $service) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');
        $resolvedUnitId = is_numeric($unitId) ? (int) $unitId : null;

        return response()->json(['data' => $this->service->board($resolvedUnitId)]);
    }

    public function upsert(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient_ref' => ['required', 'string', 'max:80'],
            'unit_id' => ['required', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'encounter_id' => ['nullable', 'integer'],
            'bed_id' => ['nullable', 'integer'],
            'foley_catheter_present' => ['sometimes', 'boolean'],
            'foley_inserted_at' => ['nullable', 'date'],
            'foley_indication_reviewed_at' => ['nullable', 'date'],
            'foley_removal_eligible' => ['sometimes', 'boolean'],
            'central_line_present' => ['sometimes', 'boolean'],
            'central_line_inserted_at' => ['nullable', 'date'],
            'central_line_dressing_due_at' => ['nullable', 'date'],
            'chg_bath_completed_at' => ['nullable', 'date'],
            'fall_risk_score' => ['nullable', 'integer', 'min:0', 'max:150'],
            'fall_risk_level' => ['sometimes', Rule::in(['low', 'moderate', 'high'])],
            'sedating_med_flag' => ['sometimes', 'boolean'],
            'bed_alarm_active' => ['sometimes', 'boolean'],
            'sitter_assigned' => ['sometimes', 'boolean'],
            'braden_score' => ['nullable', 'integer', 'min:6', 'max:23'],
            'last_repositioned_at' => ['nullable', 'date'],
            'reposition_interval_minutes' => ['sometimes', 'integer', 'min:60', 'max:480'],
            'skin_assessment_at' => ['nullable', 'date'],
            'suicide_risk_level' => ['sometimes', Rule::in(['none', 'low', 'moderate', 'high'])],
            'ligature_safe_verified' => ['sometimes', 'boolean'],
            'continuous_observation' => ['sometimes', 'boolean'],
            'high_alert_med_classes' => ['sometimes', 'array'],
            'high_alert_med_classes.*' => ['string', 'max:40'],
            'high_alert_double_check_due' => ['sometimes', 'boolean'],
            'anticoag_lab_overdue' => ['sometimes', 'boolean'],
            'bcma_compliance_pct' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'admission_med_rec_completed' => ['sometimes', 'boolean'],
            'discharge_med_rec_completed' => ['sometimes', 'boolean'],
        ]);

        return response()->json([
            'data' => $this->service->upsertProfile($validated, $request->user()?->id),
        ], 201);
    }

    public function action(Request $request, string $profileUuid): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', Rule::in([
                'foley_indication_reviewed',
                'foley_removed',
                'central_line_dressing_changed',
                'chg_bath_completed',
                'reposition_completed',
                'skin_assessment_completed',
                'bed_alarm_verified',
                'sitter_assigned',
                'ligature_safe_verified',
                'continuous_observation_started',
                'high_alert_double_checked',
                'anticoag_lab_verified',
                'admission_med_rec_completed',
                'discharge_med_rec_completed',
            ])],
        ]);

        $profile = SafetySurveillanceProfile::query()
            ->active()
            ->where('profile_uuid', $profileUuid)
            ->firstOrFail();

        return response()->json([
            'data' => $this->service->recordAction($profile, $validated['action'], $request->user()?->id),
        ]);
    }
}
