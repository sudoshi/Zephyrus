<?php

namespace Tests\Feature\Safety;

use App\Models\Encounter;
use App\Models\Patient\PatientEncounterAccessGrant;
use App\Models\Patient\PatientIdentityLink;
use App\Models\Patient\PatientPrincipal;
use App\Models\Patient\PatientSession;
use App\Models\PdsaCycle;
use App\Models\Safety\EncounterEquityProfile;
use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Unit;
use App\Models\User;
use App\Services\Cockpit\SnapshotBuilder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase4ClinicalSafetyTest extends TestCase
{
    use RefreshDatabase;

    private Unit $unit;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->unit = Unit::query()->create([
            'name' => '6 East Telemetry',
            'abbreviation' => '6E',
            'type' => 'med_surg',
            'staffed_bed_count' => 20,
            'ratio_floor' => 4,
            'access_standard_minutes' => 120,
            'is_deleted' => false,
        ]);

        $this->nurse = User::factory()->create([
            'role' => 'charge_nurse',
            'must_change_password' => false,
        ]);
    }

    private function createEncounter(string $suffix = '1'): Encounter
    {
        return Encounter::query()->create([
            'patient_ref' => 'PAT-P4-'.$suffix.'-'.Str::random(4),
            'unit_id' => $this->unit->unit_id,
            'admitted_at' => now()->subDays(2),
            'expected_discharge_date' => now()->addDay()->toDateString(),
            'acuity_tier' => 2,
            'status' => 'active',
            'is_deleted' => false,
        ]);
    }

    public function test_hro_good_catch_promotes_to_pdsa_and_pssm_enforces_all_or_nothing_attestation(): void
    {
        $createRes = $this->actingAs($this->nurse)
            ->postJson('/api/safety/hro-events', [
                'unit_id' => $this->unit->unit_id,
                'event_type' => 'good_catch',
                'harm_level' => 'B_near_miss_no_reach',
                'category' => 'medication',
                'summary' => 'Caught duplicate insulin drip bag before hang.',
                'immediate_action' => 'Held duplicate bag and verified order.',
                'candor_activated' => false,
            ])
            ->assertCreated();

        $eventId = $createRes->json('data.id');
        $this->assertNotNull($eventId);

        $promoteRes = $this->actingAs($this->nurse)
            ->postJson("/api/safety/hro-events/{$eventId}/promote-pdsa", [
                'title' => 'Dual-Verify Insulin Drip Line Handoff',
            ])
            ->assertCreated();

        $cycleId = $promoteRes->json('data.pdsaCycle.id');
        $this->assertNotNull(PdsaCycle::query()->find($cycleId));
        $this->assertSame('pdsa_linked', HroSafetyEvent::query()->find($eventId)?->status);

        $wsRes = $this->actingAs($this->nurse)
            ->getJson('/api/safety/hro-pssm')
            ->assertOk();

        $domains = collect($wsRes->json('data.pssmDomains'));
        $this->assertCount(5, $domains);

        $domain3 = $domains->firstWhere('domainNumber', 3);
        $this->assertNotNull($domain3);

        // Attempting to attest while any CMS statement is false must NOT attest
        $this->actingAs($this->nurse)
            ->patchJson("/api/safety/pssm-domains/{$domain3['id']}", [
                'attestation_status' => 'attested',
                'checks' => collect($domain3['checks'])->map(fn ($c) => [
                    'id' => $c['id'],
                    'met' => $c['id'] !== 'd3_closed_loop_pdsa',
                ])->values()->all(),
            ])
            ->assertOk()
            ->assertJsonPath('data.attestationStatus', 'in_progress')
            ->assertJsonPath('data.allMet', false);

        // Once all statements are met, attestation succeeds
        $this->actingAs($this->nurse)
            ->patchJson("/api/safety/pssm-domains/{$domain3['id']}", [
                'attestation_status' => 'attested',
                'checks' => collect($domain3['checks'])->map(fn ($c) => [
                    'id' => $c['id'],
                    'met' => true,
                ])->values()->all(),
            ])
            ->assertOk()
            ->assertJsonPath('data.attestationStatus', 'attested')
            ->assertJsonPath('data.allMet', true);
    }

    public function test_health_equity_lens_suppresses_small_cells_detects_gaps_and_launches_pdsa(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $enc = $this->createEncounter("en-{$i}");
            EncounterEquityProfile::query()->create([
                'encounter_id' => $enc->encounter_id,
                'unit_id' => $this->unit->unit_id,
                'preferred_language' => 'en',
                'interpreter_needed' => false,
                'interpreter_provided' => false,
                'race_ethnicity_group' => 'white',
                'payer_group' => 'commercial',
                'sdoh_barriers' => [],
                'ed_wait_minutes' => 22,
                'boarding_hours' => 1.5,
                'sep1_compliant' => true,
                'discharge_delay_hours' => 1.0,
                'readmitted_30d' => false,
            ]);
        }

        for ($i = 0; $i < 6; $i++) {
            $enc = $this->createEncounter("es-{$i}");
            EncounterEquityProfile::query()->create([
                'encounter_id' => $enc->encounter_id,
                'unit_id' => $this->unit->unit_id,
                'preferred_language' => 'es',
                'interpreter_needed' => true,
                'interpreter_provided' => false,
                'race_ethnicity_group' => 'hispanic_latino',
                'payer_group' => 'medicaid',
                'sdoh_barriers' => ['transportation'],
                'ed_wait_minutes' => 60,
                'boarding_hours' => 6.5,
                'sep1_compliant' => false,
                'discharge_delay_hours' => 7.0,
                'readmitted_30d' => true,
            ]);
        }

        // 2 AI/AN encounters -> MUST be suppressed (n < 5 privacy guardrail)
        for ($i = 0; $i < 2; $i++) {
            $enc = $this->createEncounter("aian-{$i}");
            EncounterEquityProfile::query()->create([
                'encounter_id' => $enc->encounter_id,
                'unit_id' => $this->unit->unit_id,
                'preferred_language' => 'en',
                'interpreter_needed' => false,
                'interpreter_provided' => false,
                'race_ethnicity_group' => 'aian_nhpi',
                'payer_group' => 'medicare',
                'sdoh_barriers' => [],
                'boarding_hours' => 2.0,
            ]);
        }

        $lensRes = $this->actingAs($this->nurse)
            ->getJson("/api/safety/health-equity?unit_id={$this->unit->unit_id}")
            ->assertOk();

        $raceStrata = collect($lensRes->json('data.strata.raceEthnicity'));
        $aian = $raceStrata->firstWhere('code', 'aian_nhpi');
        $this->assertNotNull($aian);
        $this->assertTrue($aian['suppressed']);
        $this->assertNull($aian['n']);
        $this->assertNull($aian['avgBoardingHrs']);

        $alerts = collect($lensRes->json('data.disparityAlerts'));
        $this->assertGreaterThan(0, $alerts->count());

        $firstAlert = $alerts->first();
        $this->actingAs($this->nurse)
            ->postJson('/api/safety/health-equity/pdsa', [
                'unit_id' => $this->unit->unit_id,
                'title' => $firstAlert['suggestedPdsaTitle'],
                'objective' => $firstAlert['suggestedObjective'],
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'active');
    }

    public function test_discharge_clock_precision_and_nightingale_condition_help_bridge(): void
    {
        $enc = $this->createEncounter('dc');

        $this->actingAs($this->nurse)
            ->patchJson("/api/safety/discharge-bridge/encounters/{$enc->encounter_id}", [
                'edd_status' => 'green',
                'target_discharge_before_11am' => true,
                'virtual_discharge_nurse_assigned' => true,
                'stamp_discharge_order' => true,
                'stamp_external_bed_assigned' => true,
                'mark_teach_back_complete' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.eddStatus', 'green')
            ->assertJsonPath('data.targetBefore11am', true)
            ->assertJsonPath('data.virtualDischargeNurseAssigned', true);

        $escRes = $this->actingAs($this->nurse)
            ->postJson('/api/safety/family-escalations', [
                'encounter_id' => $enc->encounter_id,
                'source_channel' => 'nightingale_app',
                'concern_category' => 'clinical_worsening',
                'urgency' => 'condition_help_stat',
                'summary' => 'Family noticed acute confusion and labored breathing.',
                'teach_back_gap' => false,
            ])
            ->assertCreated()
            ->assertJsonPath('data.hroTargetTier', 3);

        $escId = $escRes->json('data.id');
        $hroEscId = $escRes->json('data.hroEscalationId');
        $this->assertNotNull($hroEscId);
        $this->assertNotNull($escRes->json('data.linkedSafetyEventId'));

        $this->actingAs($this->nurse)
            ->patchJson("/api/safety/family-escalations/{$escId}", [
                'status' => 'resolved',
                'resolution_note' => 'RRT evaluated at bedside and stabilized patient with family present.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'resolved');

        $hroEsc = HroSafetyEscalation::query()->find($hroEscId);
        $this->assertSame('closed_loop_verified', $hroEsc?->status);
        $this->assertNotNull($hroEsc?->frontline_feedback_sent_at);
    }

    public function test_nightingale_patient_condition_help_bridges_into_hro_huddle(): void
    {
        $enc = $this->createEncounter('nightingale');

        config()->set('nightingale.enabled', true);
        config()->set('nightingale.features.messaging', true);

        $principal = PatientPrincipal::query()->create([
            'principal_uuid' => (string) Str::uuid(),
            'principal_type' => 'patient',
            'display_name' => 'Test Patient',
            'status' => 'active',
            'is_active' => true,
        ]);

        $identityLink = PatientIdentityLink::query()->create([
            'identity_link_uuid' => (string) Str::uuid(),
            'principal_id' => $principal->principal_id,
            'source_system_key' => 'demo_ehr',
            'encrypted_source_subject' => 'enc-subj-test',
            'encryption_key_version' => 'v1',
            'source_subject_digest' => hash('sha256', 'patient-cond-help-'.Str::uuid()),
            'linkage_method' => 'encounter_enrollment',
            'status' => 'verified',
        ]);

        $encounterUuid = (string) Str::uuid();
        PatientEncounterAccessGrant::query()->create([
            'grant_uuid' => (string) Str::uuid(),
            'principal_id' => $principal->principal_id,
            'identity_link_id' => $identityLink->identity_link_id,
            'encounter_uuid' => $encounterUuid,
            'source_encounter_id' => $enc->encounter_id,
            'encrypted_source_encounter_ref' => 'ENC-'.$enc->encounter_id,
            'source_encounter_ref_digest' => hash('sha256', 'enc-ref-'.Str::uuid()),
            'source_system_key' => 'demo_ehr',
            'grant_reason' => 'inpatient_care_access',
            'status' => 'active',
        ]);

        $sessionUuid = (string) Str::uuid();
        PatientSession::query()->create([
            'session_uuid' => $sessionUuid,
            'principal_id' => $principal->principal_id,
            'auth_method' => 'password',
            'status' => 'active',
            'last_authenticated_at' => now(),
            'last_seen_at' => now(),
            'expires_at' => now()->addDay(),
            'idle_expires_at' => now()->addDay(),
        ]);
        $patientToken = $principal->createToken('patient-access:'.$sessionUuid, ['patient:access'])->plainTextToken;

        $patientRes = $this->withToken($patientToken)->postJson("/api/patient/v1/encounters/{$encounterUuid}/condition-help", [
            'concern_category' => 'unmanaged_pain',
            'urgency' => 'urgent',
            'summary' => 'Pain has escalated after physical therapy; requesting nurse assessment.',
        ]);

        $this->assertSame(201, $patientRes->status(), $patientRes->content());
        $patientRes->assertJsonPath('data.escalation.urgency', 'urgent')
            ->assertJsonPath('data.escalation.hro_tier_notified', 2);

        $this->assertNotNull(FamilySafetyEscalation::query()->find($patientRes->json('data.escalation.id')));
    }

    public function test_fhir_vitals_ingestion_scores_news2_and_cockpit_snapshot_includes_clinical_safety_rollup(): void
    {
        $enc = $this->createEncounter('fhir');

        $fhirBundle = [
            'resourceType' => 'Bundle',
            'type' => 'collection',
            'entry' => [
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '9279-1']]], 'valueQuantity' => ['value' => 26, 'unit' => '/min']]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '2708-6']]], 'valueQuantity' => ['value' => 89, 'unit' => '%']]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '85354-9']]], 'component' => [['code' => ['coding' => [['code' => '8480-6']]], 'valueQuantity' => ['value' => 88, 'unit' => 'mmHg']]]]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '8867-4']]], 'valueQuantity' => ['value' => 118, 'unit' => '/min']]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '8310-5']]], 'valueQuantity' => ['value' => 101.8, 'unit' => 'degF']]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '3151-8']]], 'valueQuantity' => ['value' => 4, 'unit' => 'L/min']]],
                ['resource' => ['resourceType' => 'Observation', 'code' => ['coding' => [['system' => 'http://loinc.org', 'code' => '80288-4']]], 'valueString' => 'Confusion']],
            ],
        ];

        $res = $this->actingAs($this->nurse)
            ->postJson('/api/safety/telemetry/fhir-observations', [
                'encounter_id' => $enc->encounter_id,
                'fhir_payload' => $fhirBundle,
            ]);

        $this->assertSame(201, $res->status(), $res->content());

        $this->assertSame(7, $res->json('data.observationsParsed'));
        $this->assertTrue($res->json('data.event.singleParamRed'));
        $this->assertSame('high', $res->json('data.event.riskBand'));
        $this->assertGreaterThanOrEqual(10, $res->json('data.event.news2Score'));

        $snapshot = app(SnapshotBuilder::class)->build();
        $this->assertArrayHasKey('clinicalSafety', $snapshot);
        $this->assertSame('crit', $snapshot['clinicalSafety']['status']);
        $this->assertGreaterThanOrEqual(1, $snapshot['clinicalSafety']['news2RedCount']);
        $this->assertGreaterThanOrEqual(1, InpatientDeteriorationEvent::query()->where('encounter_id', $enc->encounter_id)->count());
    }

    public function test_phase4_inertia_workspaces_render_for_authenticated_staff(): void
    {
        $this->actingAs($this->nurse)->get('/safety/hro-pssm')->assertOk();
        $this->actingAs($this->nurse)->get('/safety/health-equity')->assertOk();
        $this->actingAs($this->nurse)->get('/safety/discharge-family')->assertOk();
    }
}
