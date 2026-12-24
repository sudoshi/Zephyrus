<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Encounter;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Safety\PssmDomainAttestation;
use App\Models\Unit;
use App\Services\Safety\HroLearningAndPssmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class HroAndPssmController extends Controller
{
    public function __construct(private readonly HroLearningAndPssmService $service) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');
        $year = $request->query('year');

        return response()->json([
            'data' => $this->service->workspace(
                is_numeric($unitId) ? (int) $unitId : null,
                is_numeric($year) ? (int) $year : null,
            ),
        ]);
    }

    public function storeEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'encounter_id' => ['nullable', 'integer', Rule::exists(Encounter::class, 'encounter_id')],
            'event_type' => ['required', 'string', 'in:good_catch,near_miss,precursor_safety,serious_safety,high_alert_med,condition_help'],
            'harm_level' => ['nullable', 'string', 'in:A_unsafe_condition,B_near_miss_no_reach,C_reached_no_harm,D_monitoring_required,E_temporary_harm,F_prolonged_hospitalization,G_permanent_harm,H_life_sustaining_intervention,I_death'],
            'category' => ['required', 'string', 'in:medication,fall,hai,handoff,deterioration,diagnostic,equity_barrier,behavioral_ligature,equipment,other'],
            'summary' => ['required', 'string', 'max:2000'],
            'immediate_action' => ['nullable', 'string', 'max:1000'],
            'contributing_factors' => ['nullable', 'array'],
            'contributing_factors.*' => ['string', 'max:100'],
            'reported_by_role' => ['nullable', 'string', 'max:64'],
            'anonymous' => ['nullable', 'boolean'],
            'candor_activated' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'data' => $this->service->recordEvent($validated, $request->user()?->id),
        ], 201);
    }

    public function updateEvent(Request $request, HroSafetyEvent $event): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', 'in:reported,triaged,rca_active,pdsa_linked,closed'],
            'harm_level' => ['nullable', 'string', 'in:A_unsafe_condition,B_near_miss_no_reach,C_reached_no_harm,D_monitoring_required,E_temporary_harm,F_prolonged_hospitalization,G_permanent_harm,H_life_sustaining_intervention,I_death'],
            'candor_activated' => ['nullable', 'boolean'],
            'candor_status' => ['nullable', 'string', 'in:not_applicable,disclosure_pending,family_met,resolution_complete'],
            'rca_summary' => ['nullable', 'string', 'max:3000'],
            'feedback_to_reporter' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => $this->service->updateEvent($event, $validated),
        ]);
    }

    public function promoteToPdsa(Request $request, HroSafetyEvent $event): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:255'],
            'owner' => ['nullable', 'string', 'max:120'],
            'objective' => ['nullable', 'string', 'max:1000'],
            'rationale' => ['nullable', 'string', 'max:2000'],
            'prediction' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => $this->service->promoteToPdsa($event, $validated, $request->user()?->name),
        ], 201);
    }

    public function updatePssmDomain(Request $request, PssmDomainAttestation $domain): JsonResponse
    {
        $validated = $request->validate([
            'attestation_status' => ['nullable', 'string', 'in:not_started,in_progress,ready_for_nhsn,attested'],
            'executive_owner' => ['nullable', 'string', 'max:120'],
            'evidence_notes' => ['nullable', 'string', 'max:2000'],
            'checks' => ['nullable', 'array'],
            'checks.*.id' => ['required_with:checks', 'string', 'max:80'],
            'checks.*.met' => ['required_with:checks', 'boolean'],
        ]);

        return response()->json([
            'data' => $this->service->updatePssmDomain($domain, $validated, $request->user()?->id),
        ]);
    }
}
