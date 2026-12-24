<?php

namespace App\Http\Controllers\Api\Patient;

use App\Http\Concerns\RendersPatientEnvelope;
use App\Http\Controllers\Controller;
use App\Models\Patient\PatientEncounterAccessGrant;
use App\Models\Patient\PatientPrincipal;
use App\Services\Safety\DischargeAndFamilyBridgeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Nightingale Patient & Family "Condition Help" / Speak-Up Safety Bridge.
 *
 * Allows an authenticated patient or family representative with an active
 * encounter grant to dispatch a bedside safety concern directly into the
 * staff Condition-Help queue and Tiered HRO Daily Safety Huddle without
 * ever leaking internal encounter IDs back over the patient wire.
 */
class ConditionHelpController extends Controller
{
    use RendersPatientEnvelope;

    public function __construct(private readonly DischargeAndFamilyBridgeService $bridge) {}

    public function store(Request $request, string $encounterUuid): JsonResponse
    {
        /** @var PatientPrincipal $principal */
        $principal = $request->user();

        $grant = PatientEncounterAccessGrant::query()
            ->where('principal_id', $principal->principal_id)
            ->where('encounter_uuid', $encounterUuid)
            ->where('status', 'active')
            ->first();

        if ($grant === null) {
            return response()->json([
                'error' => [
                    'code' => 'encounter_access_denied',
                    'message' => 'No active encounter access grant was found for this request.',
                ],
            ], 403);
        }

        $validated = $request->validate([
            'concern_category' => ['required', 'string', 'in:clinical_worsening,unmanaged_pain,medication_question,communication_breakdown,discharge_confusion,safety_hazard'],
            'urgency' => ['nullable', 'string', 'in:routine,urgent,condition_help_stat'],
            'summary' => ['required', 'string', 'max:1500'],
            'teach_back_gap' => ['nullable', 'boolean'],
        ]);

        $created = $this->bridge->recordFamilyEscalation([
            'encounter_id' => $grant->source_encounter_id,
            'source_channel' => 'nightingale_app',
            'concern_category' => $validated['concern_category'],
            'urgency' => $validated['urgency'] ?? 'condition_help_stat',
            'summary' => $validated['summary'],
            'teach_back_gap' => (bool) ($validated['teach_back_gap'] ?? false),
        ]);

        return $this->patientEnvelope(
            [
                'escalation' => [
                    'id' => $created['id'],
                    'status' => $created['status'],
                    'urgency' => $created['urgency'],
                    'concern_category' => $created['concernCategory'],
                    'hro_tier_notified' => $created['hroTargetTier'],
                    'created_at' => $created['createdAt'],
                ],
            ],
            [
                'source_freshness' => [
                    'status' => 'current',
                    'observed_at' => now()->toISOString(),
                ],
            ],
            status: 201,
        );
    }
}
