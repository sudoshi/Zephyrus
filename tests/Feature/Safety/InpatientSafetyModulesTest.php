<?php

namespace Tests\Feature\Safety;

use App\Models\Bed;
use App\Models\BedRequest;
use App\Models\Encounter;
use App\Models\Unit;
use App\Models\User;
use App\Rtdc\Optimizer\BedFeasibility;
use App\Services\AcuityService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InpatientSafetyModulesTest extends TestCase
{
    use RefreshDatabase;

    private Unit $unit;

    private User $nurse;

    private User $basicUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->unit = Unit::query()->create([
            'name' => '4 West Med-Surg',
            'abbreviation' => '4W',
            'type' => 'med_surg',
            'staffed_bed_count' => 16,
            'ratio_floor' => 4,
            'access_standard_minutes' => 120,
            'is_deleted' => false,
        ]);

        $this->nurse = User::factory()->create(['role' => 'charge_nurse']);
        $this->basicUser = User::factory()->create(['role' => 'user']);
    }

    public function test_3b_harm_prevention_board_tracks_gaps_and_records_bedside_actions(): void
    {
        // Unprivileged user cannot write
        $this->actingAs($this->basicUser)
            ->postJson('/api/safety/harm-prevention', ['patient_ref' => 'ENC-1', 'unit_id' => $this->unit->unit_id])
            ->assertForbidden();

        // Charge nurse upserts high-risk surveillance profile
        $created = $this->actingAs($this->nurse)
            ->postJson('/api/safety/harm-prevention', [
                'patient_ref' => 'ENC-SAFE-01',
                'unit_id' => $this->unit->unit_id,
                'foley_catheter_present' => true,
                'foley_inserted_at' => now()->subDays(3)->toIso8601String(),
                'foley_removal_eligible' => true,
                'central_line_present' => true,
                'central_line_inserted_at' => now()->subDays(5)->toIso8601String(),
                'central_line_dressing_due_at' => now()->subHours(2)->toIso8601String(),
                'fall_risk_score' => 65,
                'fall_risk_level' => 'high',
                'bed_alarm_active' => false,
                'braden_score' => 12,
                'last_repositioned_at' => now()->subHours(4)->toIso8601String(),
                'suicide_risk_level' => 'high',
                'ligature_safe_verified' => false,
                'continuous_observation' => false,
                'high_alert_med_classes' => ['anticoagulant', 'insulin_infusion'],
                'high_alert_double_check_due' => true,
                'anticoag_lab_overdue' => true,
            ])
            ->assertCreated()
            ->json('data');

        $this->assertSame(6, $created['criticalCount']);

        $uuid = $created['profileUuid'];

        // Record bedside actions and watch critical count drop
        $this->actingAs($this->nurse)
            ->postJson("/api/safety/harm-prevention/{$uuid}/action", ['action' => 'foley_removed'])
            ->assertOk()
            ->assertJsonPath('data.domains.cauti.status', 'ok');

        $this->actingAs($this->nurse)
            ->postJson("/api/safety/harm-prevention/{$uuid}/action", ['action' => 'bed_alarm_verified'])
            ->assertOk()
            ->assertJsonPath('data.domains.falls.status', 'ok');

        $this->actingAs($this->nurse)
            ->postJson("/api/safety/harm-prevention/{$uuid}/action", ['action' => 'reposition_completed'])
            ->assertOk();

        // Inertia page renders
        $this->actingAs($this->nurse)
            ->get('/safety/harm-prevention')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Safety/HarmPrevention')
                ->where('initialBoard.summary.monitoredPatients', 1));
    }

    public function test_3c_acuity_v2_uses_live_staffing_plans_skill_mix_and_virtual_rns(): void
    {
        $shift = match (true) {
            now()->hour >= 7 && now()->hour < 15 => 'day',
            now()->hour >= 15 && now()->hour < 23 => 'evening',
            default => 'night',
        };

        DB::table('prod.staffing_plans')->insert([
            [
                'plan_uuid' => (string) Str::uuid(),
                'unit_id' => $this->unit->unit_id,
                'unit_label' => '4W',
                'role' => 'rn',
                'shift_date' => Carbon::today()->toDateString(),
                'shift' => $shift,
                'required_count' => 4,
                'scheduled_count' => 2,
                'actual_count' => 2,
                'ratio_target' => 4.0,
                'is_deleted' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'plan_uuid' => (string) Str::uuid(),
                'unit_id' => $this->unit->unit_id,
                'unit_label' => '4W',
                'role' => 'tech',
                'shift_date' => Carbon::today()->toDateString(),
                'shift' => $shift,
                'required_count' => 2,
                'scheduled_count' => 2,
                'actual_count' => 2,
                'ratio_target' => null,
                'is_deleted' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        // Seed 6 high-acuity (tier 3 -> 1.7 each = 10.2 load > 2 RNs * 4 = 8.0 budget)
        for ($i = 1; $i <= 6; $i++) {
            Encounter::query()->create([
                'patient_ref' => "ACU-{$i}",
                'unit_id' => $this->unit->unit_id,
                'acuity_tier' => 3,
                'status' => 'active',
                'admitted_at' => now()->subHours(6),
                'is_deleted' => false,
            ]);
        }

        $snapshot = app(AcuityService::class)->unitSafetySnapshot($this->unit->unit_id);

        $this->assertSame('live_staffing_plan', $snapshot['staffingSource']);
        $this->assertSame(2, $snapshot['actualRns']);
        $this->assertSame(50.0, $snapshot['rnSkillMixPct']);
        $this->assertSame('high', $snapshot['missedCareRisk']);
        $this->assertFalse($snapshot['nurseSafetyToAccept']);
        $this->assertFalse(app(AcuityService::class)->canAccept($this->unit->unit_id, 1));
    }

    public function test_3c_bed_feasibility_v2_enforces_airborne_protective_and_clinical_capabilities(): void
    {
        $standardIsoBed = Bed::query()->create([
            'unit_id' => $this->unit->unit_id,
            'label' => '4W-01',
            'status' => 'available',
            'bed_type' => 'standard',
            'isolation_capable' => true,
            'capability_tags' => ['contact'],
            'is_deleted' => false,
        ]);

        $airborneLigatureBed = Bed::query()->create([
            'unit_id' => $this->unit->unit_id,
            'label' => '4W-02',
            'status' => 'available',
            'bed_type' => 'negative_pressure',
            'isolation_capable' => true,
            'capability_tags' => ['airborne_aiir', 'ligature_safe', 'telemetry'],
            'is_deleted' => false,
        ]);

        $req = BedRequest::query()->create([
            'patient_ref' => 'ISO-AIR-01',
            'source' => 'ed',
            'service' => 'Medicine',
            'acuity_tier' => 2,
            'isolation_required' => 'airborne',
            'isolation_class' => 'airborne',
            'required_unit_type' => 'med_surg',
            'required_capabilities' => ['ligature_safe', 'telemetry'],
            'status' => 'pending',
            'is_deleted' => false,
        ]);

        $feasibility = app(BedFeasibility::class);

        $this->assertNotNull($feasibility->violation($req, $standardIsoBed->load('unit')));
        $this->assertStringContainsString('airborne', (string) $feasibility->violation($req, $standardIsoBed->load('unit')));
        $this->assertNull($feasibility->violation($req, $airborneLigatureBed->load('unit')));

        // EVS web surface renders
        $this->actingAs($this->nurse)
            ->get('/evs')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Evs/FlowBoard'));
    }

    public function test_3d_ipass_handoffs_and_tiered_hro_safety_huddles_close_the_loop(): void
    {
        // Create structured I-PASS handoff
        $handoff = $this->actingAs($this->nurse)
            ->postJson('/api/safety/handoffs', [
                'patient_ref' => 'ENC-IPASS-01',
                'from_unit_id' => $this->unit->unit_id,
                'handoff_type' => 'shift_change',
                'illness_severity' => 'watcher',
                'patient_summary' => 'Sepsis secondary to UTI, responding to IV ceftriaxone.',
                'action_list' => ['Repeat lactate at 14:00', 'Reassess BP q1h'],
                'situational_awareness' => 'If SBP < 90 or MAP < 65, call RRT and prepare norepinephrine.',
            ])
            ->assertCreated()
            ->json('data');

        $this->assertSame('sent', $handoff['status']);

        // Receiver synthesis read-back acknowledges handoff
        $this->actingAs($this->nurse)
            ->postJson("/api/safety/handoffs/{$handoff['handoffUuid']}/acknowledge", [
                'synthesis_by_receiver' => 'Confirmed watcher status; will recheck lactate at 14:00 and trigger RRT if SBP < 90.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'acknowledged');

        // Open Tier 1 HRO huddle, log escalation, and close frontline feedback loop
        $huddle = $this->actingAs($this->nurse)
            ->postJson('/api/safety/hro-huddles', [
                'tier' => 1,
                'unit_id' => $this->unit->unit_id,
                'shift' => 'day',
                'staffing_safety_status' => 'amber',
                'good_catches_count' => 2,
            ])
            ->assertCreated()
            ->json('data');

        $escalation = $this->actingAs($this->nurse)
            ->postJson('/api/safety/hro-escalations', [
                'hro_safety_huddle_id' => $huddle['huddleId'],
                'source_tier' => 1,
                'target_tier' => 2,
                'unit_id' => $this->unit->unit_id,
                'category' => 'good_catch',
                'severity' => 'warning',
                'title' => 'Duplicate look-alike heparin bag caught during double-check',
            ])
            ->assertCreated()
            ->json('data');

        $this->actingAs($this->nurse)
            ->postJson("/api/safety/hro-escalations/{$escalation['escalationUuid']}/verify-feedback")
            ->assertOk()
            ->assertJsonPath('data.status', 'closed_loop_verified');

        $this->actingAs($this->nurse)
            ->get('/safety/handoffs-huddles')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Safety/HandoffsAndHuddles'));
    }

    public function test_3a_inpatient_news2_rrt_and_sep1_bundle_surveillance(): void
    {
        // Incomplete vital set never reads low
        $incomplete = $this->actingAs($this->nurse)
            ->postJson('/api/safety/deterioration/observations', [
                'patient_ref' => 'ENC-INC-01',
                'unit_id' => $this->unit->unit_id,
                'heart_rate' => 76,
            ])
            ->assertCreated()
            ->json('data');
        $this->assertSame('incomplete', $incomplete['riskBand']);

        // Single-parameter red score (SpO2 89% = 3 pts) triggers low_medium urgent band
        $redParam = $this->actingAs($this->nurse)
            ->postJson('/api/safety/deterioration/observations', [
                'patient_ref' => 'ENC-RED-01',
                'unit_id' => $this->unit->unit_id,
                'respiratory_rate' => 18,
                'spo2' => 89,
                'systolic_bp' => 124,
                'heart_rate' => 82,
                'temperature_c' => 37.0,
                'acvpu' => 'alert',
            ])
            ->assertCreated()
            ->json('data');
        $this->assertTrue($redParam['singleParamRed']);
        $this->assertSame('low_medium', $redParam['riskBand']);
        $this->assertTrue($redParam['sepsisScreenRecommended']);

        // High NEWS2 (hypotensive + tachycardic + febrile + new confusion) -> RRT lifecycle
        $high = $this->actingAs($this->nurse)
            ->postJson('/api/safety/deterioration/observations', [
                'patient_ref' => 'ENC-SEP-01',
                'unit_id' => $this->unit->unit_id,
                'respiratory_rate' => 26,
                'spo2' => 91,
                'supplemental_o2' => true,
                'systolic_bp' => 86,
                'heart_rate' => 134,
                'temperature_c' => 39.2,
                'acvpu' => 'confusion',
            ])
            ->assertCreated()
            ->json('data');
        $this->assertSame('high', $high['riskBand']);
        $this->assertGreaterThanOrEqual(7, $high['news2Score']);

        $this->actingAs($this->nurse)
            ->postJson("/api/safety/deterioration/{$high['deteriorationUuid']}/rrt", ['action' => 'trigger'])
            ->assertOk()
            ->assertJsonPath('data.rrtStatus', 'triggered');

        $this->actingAs($this->nurse)
            ->postJson("/api/safety/deterioration/{$high['deteriorationUuid']}/rrt", ['action' => 'arrive'])
            ->assertOk()
            ->assertJsonPath('data.rrtStatus', 'bedside');

        // Live SEP-1 Sepsis Bundle -> complete all 3h milestones
        $bundle = $this->actingAs($this->nurse)
            ->postJson('/api/safety/sepsis-bundles', [
                'patient_ref' => 'ENC-SEP-01',
                'unit_id' => $this->unit->unit_id,
                'hypotension_or_lactate_ge4' => true,
            ])
            ->assertCreated()
            ->json('data');
        $bUuid = $bundle['bundleUuid'];

        $this->actingAs($this->nurse)->postJson("/api/safety/sepsis-bundles/{$bUuid}/milestones", ['milestone' => 'lactate', 'lactate_value' => 4.6])->assertOk();
        $this->actingAs($this->nurse)->postJson("/api/safety/sepsis-bundles/{$bUuid}/milestones", ['milestone' => 'blood_cultures'])->assertOk();
        $this->actingAs($this->nurse)->postJson("/api/safety/sepsis-bundles/{$bUuid}/milestones", ['milestone' => 'broad_spectrum_abx'])->assertOk();
        $this->actingAs($this->nurse)->postJson("/api/safety/sepsis-bundles/{$bUuid}/milestones", ['milestone' => 'fluids_initiated'])
            ->assertOk()
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.bundleStatus', 'compliant');

        $this->actingAs($this->nurse)
            ->get('/safety/deterioration')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Safety/Deterioration'));
    }
}
