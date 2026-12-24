<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Safety\ClinicalHandoff;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyHuddle;
use App\Models\Unit;
use App\Services\Safety\HandoffAndHuddleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class HandoffAndHuddleController extends Controller
{
    public function __construct(private readonly HandoffAndHuddleService $service) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');

        return response()->json([
            'data' => $this->service->workspace(is_numeric($unitId) ? (int) $unitId : null),
        ]);
    }

    public function storeHandoff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient_ref' => ['required', 'string', 'max:80'],
            'encounter_id' => ['nullable', 'integer'],
            'from_unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'to_unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'handoff_type' => ['required', Rule::in(['shift_change', 'ed_to_inpatient', 'or_pacu_to_unit', 'inter_unit_transfer', 'rapid_response'])],
            'illness_severity' => ['required', Rule::in(['stable', 'watcher', 'unstable'])],
            'patient_summary' => ['required', 'string', 'min:5', 'max:2000'],
            'action_list' => ['sometimes', 'array'],
            'action_list.*' => ['string', 'max:300'],
            'situational_awareness' => ['required', 'string', 'min:5', 'max:2000'],
        ]);

        return response()->json([
            'data' => $this->service->createHandoff($validated, $request->user()?->id, $request->user()?->name),
        ], 201);
    }

    public function acknowledgeHandoff(Request $request, string $handoffUuid): JsonResponse
    {
        $validated = $request->validate([
            'synthesis_by_receiver' => ['required', 'string', 'min:5', 'max:2000'],
        ]);

        $handoff = ClinicalHandoff::query()
            ->active()
            ->where('handoff_uuid', $handoffUuid)
            ->firstOrFail();

        return response()->json([
            'data' => $this->service->acknowledgeHandoff(
                $handoff,
                $validated['synthesis_by_receiver'],
                $request->user()?->id,
                $request->user()?->name,
            ),
        ]);
    }

    public function storeHuddle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tier' => ['required', 'integer', 'min:1', 'max:4'],
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'service_line' => ['nullable', 'string', 'max:80'],
            'shift' => ['sometimes', Rule::in(['day', 'evening', 'night'])],
            'huddle_date' => ['nullable', 'date'],
            'facilitator_name' => ['nullable', 'string', 'max:120'],
            'lookback_24h_summary' => ['nullable', 'string', 'max:2000'],
            'lookahead_24h_risks' => ['nullable', 'string', 'max:2000'],
            'staffing_safety_status' => ['sometimes', Rule::in(['green', 'amber', 'red'])],
            'equipment_status' => ['sometimes', Rule::in(['green', 'amber', 'red'])],
            'safety_events_count' => ['sometimes', 'integer', 'min:0', 'max:500'],
            'good_catches_count' => ['sometimes', 'integer', 'min:0', 'max:500'],
        ]);

        return response()->json([
            'data' => $this->service->createHuddle($validated, $request->user()?->id, $request->user()?->name),
        ], 201);
    }

    public function completeHuddle(string $huddleUuid): JsonResponse
    {
        $huddle = HroSafetyHuddle::query()
            ->active()
            ->where('huddle_uuid', $huddleUuid)
            ->firstOrFail();

        return response()->json(['data' => $this->service->completeHuddle($huddle)]);
    }

    public function storeEscalation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'hro_safety_huddle_id' => ['nullable', 'integer'],
            'source_tier' => ['sometimes', 'integer', 'min:1', 'max:4'],
            'target_tier' => ['sometimes', 'integer', 'min:1', 'max:4'],
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'category' => ['required', Rule::in(['patient_safety', 'staffing', 'infection_control', 'medication', 'equipment', 'flow', 'good_catch'])],
            'severity' => ['sometimes', Rule::in(['watch', 'warning', 'critical'])],
            'title' => ['required', 'string', 'min:3', 'max:180'],
            'description' => ['nullable', 'string', 'max:2000'],
            'owner_name' => ['nullable', 'string', 'max:120'],
        ]);

        return response()->json([
            'data' => $this->service->createEscalation($validated, $request->user()?->id),
        ], 201);
    }

    public function resolveEscalation(Request $request, string $escalationUuid): JsonResponse
    {
        $validated = $request->validate([
            'resolution_note' => ['required', 'string', 'min:3', 'max:2000'],
            'frontline_feedback_sent' => ['sometimes', 'boolean'],
        ]);

        $escalation = HroSafetyEscalation::query()
            ->active()
            ->where('escalation_uuid', $escalationUuid)
            ->firstOrFail();

        return response()->json([
            'data' => $this->service->resolveEscalation(
                $escalation,
                $validated['resolution_note'],
                (bool) ($validated['frontline_feedback_sent'] ?? false),
            ),
        ]);
    }

    public function verifyFeedback(string $escalationUuid): JsonResponse
    {
        $escalation = HroSafetyEscalation::query()
            ->active()
            ->where('escalation_uuid', $escalationUuid)
            ->firstOrFail();

        return response()->json(['data' => $this->service->verifyFrontlineFeedback($escalation)]);
    }
}
