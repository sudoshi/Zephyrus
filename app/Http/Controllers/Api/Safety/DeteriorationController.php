<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Safety\SepsisBundle;
use App\Models\Unit;
use App\Services\Safety\InpatientDeteriorationService;
use App\Services\Safety\InpatientVitalsIngestionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class DeteriorationController extends Controller
{
    public function __construct(
        private readonly InpatientDeteriorationService $service,
        private readonly InpatientVitalsIngestionService $vitalsIngestion,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');

        return response()->json([
            'data' => $this->service->board(is_numeric($unitId) ? (int) $unitId : null),
        ]);
    }

    public function storeObservation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient_ref' => ['required', 'string', 'max:80'],
            'unit_id' => ['required', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'encounter_id' => ['nullable', 'integer'],
            'bed_id' => ['nullable', 'integer'],
            'respiratory_rate' => ['nullable', 'numeric', 'min:0', 'max:80'],
            'spo2' => ['nullable', 'numeric', 'min:40', 'max:100'],
            'spo2_scale' => ['sometimes', Rule::in(['scale_1', 'scale_2'])],
            'supplemental_o2' => ['sometimes', 'boolean'],
            'systolic_bp' => ['nullable', 'numeric', 'min:30', 'max:300'],
            'heart_rate' => ['nullable', 'numeric', 'min:15', 'max:260'],
            'temperature_c' => ['nullable', 'numeric', 'min:25', 'max:45'],
            'acvpu' => ['nullable', Rule::in(['alert', 'confusion', 'voice', 'pain', 'unresponsive'])],
            'observed_at' => ['nullable', 'date'],
        ]);

        return response()->json([
            'data' => $this->service->recordObservation($validated, $request->user()?->id),
        ], 201);
    }

    public function ingestFhirObservations(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'encounter_id' => ['nullable', 'integer', Rule::exists(Encounter::class, 'encounter_id')],
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'patient_ref' => ['nullable', 'string', 'max:80'],
            'spo2_scale' => ['sometimes', Rule::in(['scale_1', 'scale_2'])],
            'fhir_payload' => ['required', 'array'],
            'fhir_payload.resourceType' => ['required', 'string', Rule::in(['Observation', 'Bundle'])],
        ]);

        try {
            $result = $this->vitalsIngestion->ingestFhirPayload(
                (array) $request->input('fhir_payload'),
                isset($validated['encounter_id']) ? (int) $validated['encounter_id'] : null,
                isset($validated['unit_id']) ? (int) $validated['unit_id'] : null,
                $validated['patient_ref'] ?? null,
                (string) ($validated['spo2_scale'] ?? 'scale_1'),
                $request->user()?->id,
            );
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json(['data' => $result], 201);
    }

    public function transitionRrt(Request $request, string $deteriorationUuid): JsonResponse
    {
        $validated = $request->validate([
            'action' => ['required', Rule::in(['trigger', 'dispatch', 'arrive', 'resolve'])],
            'outcome' => ['nullable', Rule::in(['stabilized_on_unit', 'transferred_to_icu', 'code_blue', 'comfort_care', 'other'])],
        ]);

        $event = InpatientDeteriorationEvent::query()
            ->active()
            ->where('deterioration_uuid', $deteriorationUuid)
            ->firstOrFail();

        return response()->json([
            'data' => $this->service->transitionRrt($event, $validated['action'], $validated['outcome'] ?? null),
        ]);
    }

    public function storeSepsisBundle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'patient_ref' => ['required', 'string', 'max:80'],
            'unit_id' => ['required', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'encounter_id' => ['nullable', 'integer'],
            'time_zero_at' => ['nullable', 'date'],
            'trigger_source' => ['sometimes', Rule::in(['news2_screen', 'ed_triage', 'lab_lactate', 'clinician_order'])],
            'hypotension_or_lactate_ge4' => ['sometimes', 'boolean'],
            'owner_name' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => $this->service->openSepsisBundle($validated),
        ], 201);
    }

    public function recordSepsisMilestone(Request $request, string $bundleUuid): JsonResponse
    {
        $validated = $request->validate([
            'milestone' => ['required', Rule::in(['lactate', 'repeat_lactate', 'blood_cultures', 'broad_spectrum_abx', 'fluids_initiated', 'fluids_completed', 'vasopressor'])],
            'lactate_value' => ['nullable', 'numeric', 'min:0', 'max:40'],
            'at' => ['nullable', 'date'],
        ]);

        $bundle = SepsisBundle::query()
            ->active()
            ->where('bundle_uuid', $bundleUuid)
            ->firstOrFail();

        return response()->json([
            'data' => $this->service->recordSepsisMilestone($bundle, $validated['milestone'], $validated),
        ]);
    }
}
