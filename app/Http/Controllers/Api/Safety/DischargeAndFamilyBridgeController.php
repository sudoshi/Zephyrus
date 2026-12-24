<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Unit;
use App\Services\Safety\DischargeAndFamilyBridgeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DischargeAndFamilyBridgeController extends Controller
{
    public function __construct(private readonly DischargeAndFamilyBridgeService $service) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');

        return response()->json([
            'data' => $this->service->workspace(is_numeric($unitId) ? (int) $unitId : null),
        ]);
    }

    public function updateDischargeClock(Request $request, Encounter $encounter): JsonResponse
    {
        $validated = $request->validate([
            'edd_status' => ['nullable', 'string', 'in:green,yellow,red'],
            'target_discharge_before_11am' => ['nullable', 'boolean'],
            'virtual_discharge_nurse_assigned' => ['nullable', 'boolean'],
            'stamp_discharge_order' => ['nullable', 'boolean'],
            'stamp_external_bed_assigned' => ['nullable', 'boolean'],
            'mark_teach_back_complete' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'data' => $this->service->updateDischargeClock($encounter, $validated),
        ]);
    }

    public function storeFamilyEscalation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'encounter_id' => ['nullable', 'integer', Rule::exists(Encounter::class, 'encounter_id')],
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'source_channel' => ['nullable', 'string', 'in:nightingale_app,bedside_call,family_portal,interpreter_line'],
            'concern_category' => ['required', 'string', 'in:clinical_worsening,unmanaged_pain,medication_question,communication_breakdown,discharge_confusion,safety_hazard'],
            'urgency' => ['required', 'string', 'in:routine,urgent,condition_help_stat'],
            'summary' => ['required', 'string', 'max:2000'],
            'teach_back_gap' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'data' => $this->service->recordFamilyEscalation($validated, $request->user()?->id),
        ], 201);
    }

    public function transitionFamilyEscalation(Request $request, FamilySafetyEscalation $escalation): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:acknowledged,bedside_huddle_active,resolved'],
            'resolution_note' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => $this->service->transitionFamilyEscalation($escalation, $validated, $request->user()?->id),
        ]);
    }
}
