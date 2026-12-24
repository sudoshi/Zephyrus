<?php

declare(strict_types=1);

namespace Tests\Feature\Ed;

use App\Services\Cockpit\DrillBuilder;
use App\Services\Ed\TreatmentService;
use App\Services\Ed\TriageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** prod.ed_visits holds times, acuity and disposition. Anything else on an ED board is generated. */
final class EdBoardEvidenceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-23 12:00:00');
        config(['demo.enabled' => false]);
    }

    public function test_triage_leaves_unrecorded_fields_empty_outside_demo_mode(): void
    {
        $this->visit(['esi_level' => 2]);

        $payload = app(TriageService::class)->build();

        $this->assertNull($payload['queue'][0]['chiefComplaint']);
        $this->assertNull($payload['queue'][0]['triageRoom']);
        $this->assertArrayNotHasKey('patientName', $payload['queue'][0]);
        $this->assertSame([], $payload['simulatedFields']);
    }

    public function test_treatment_leaves_unrecorded_fields_empty_outside_demo_mode(): void
    {
        $this->visit(['esi_level' => 2, 'provider_seen_at' => now()->subMinutes(30)]);

        $payload = app(TreatmentService::class)->build();

        foreach (['room', 'chiefComplaint', 'provider', 'nurse', 'pendingOrders'] as $field) {
            $this->assertNull($payload['board'][0][$field], $field);
        }
        $this->assertSame([], $payload['simulatedFields']);
    }

    public function test_demo_mode_names_every_field_it_fills_in(): void
    {
        config(['demo.enabled' => true]);
        $this->visit(['esi_level' => 2, 'provider_seen_at' => now()->subMinutes(30)]);

        $triage = app(TriageService::class)->build();
        $treatment = app(TreatmentService::class)->build();

        $this->assertNotNull($triage['queue'][0]['chiefComplaint']);
        $this->assertSame(['chief complaint', 'room'], $triage['simulatedFields']);
        $this->assertNotNull($treatment['board'][0]['provider']);
        $this->assertSame(['room', 'chief complaint', 'care team', 'pending orders'], $treatment['simulatedFields']);
        $this->assertSame($triage['queue'][0]['chiefComplaint'], $treatment['board'][0]['chiefComplaint']);
    }

    public function test_a_missing_esi_is_never_presented_as_urgent(): void
    {
        $this->visit(['esi_level' => null]);
        $this->visit(['esi_level' => null, 'provider_seen_at' => now()->subMinutes(5)]);

        $triage = app(TriageService::class)->build();
        $treatment = app(TreatmentService::class)->build();

        $this->assertNull($triage['queue'][0]['esi']);
        $this->assertSame('No ESI recorded', $triage['queue'][0]['esiLabel']);
        $this->assertSame(0, $triage['kpis']['highAcuity']);
        $this->assertSame(2, $triage['kpis']['withoutEsi']);
        $this->assertSame(0, array_sum(array_column($triage['esiBreakdown'], 'count')));
        $this->assertNull($treatment['board'][0]['esiLevel']);
        $this->assertSame(1, collect($treatment['acuityMix'])->firstWhere('esi', 'No ESI')['count']);
    }

    public function test_an_untriaged_patient_past_the_triage_target_still_counts_as_over_target(): void
    {
        $this->visit(['esi_level' => null, 'arrived_at' => now()->subMinutes(25)]);

        $this->assertSame(1, app(TriageService::class)->build()['kpis']['overTarget']);
    }

    public function test_the_wait_ends_when_a_provider_sees_the_patient(): void
    {
        $this->visit(['esi_level' => 3, 'arrived_at' => now()->subMinutes(300), 'provider_seen_at' => now()->subMinutes(280)]);
        $this->visit(['esi_level' => 3, 'arrived_at' => now()->subMinutes(40)]);

        $payload = app(TriageService::class)->build();

        $this->assertSame(40, $payload['kpis']['longestWaitMinutes']);
        $this->assertSame([40], array_column($payload['longestWaits'], 'waitMinutes'));
        $this->assertSame(1, $payload['kpis']['overTarget']);
    }

    public function test_medians_without_observations_are_unknown_rather_than_zero(): void
    {
        $this->assertNull(app(TriageService::class)->build()['kpis']['medianDoorToTriage']);
        $this->assertNull(app(TreatmentService::class)->build()['kpis']['medianTreatmentTime']['value']);
    }

    public function test_the_cockpit_drill_uses_the_same_evidence(): void
    {
        $this->visit(['esi_level' => null, 'provider_seen_at' => now()->subMinutes(30)]);

        $board = collect(app(DrillBuilder::class)->build('ed')['tables'])
            ->first(fn (array $table): bool => str_starts_with($table['caption'], 'Active track board'));

        $this->assertSame('Not recorded', $board['rows'][0]['complaint']);
        $this->assertSame('Not recorded', $board['rows'][0]['provider']['v']);
        $this->assertSame('No ESI', $board['rows'][0]['esi']['tag']['text']);
    }

    /** @param  array<string, mixed>  $attributes */
    private function visit(array $attributes): void
    {
        DB::table('prod.ed_visits')->insert($attributes + [
            'patient_ref' => 'sim-'.uniqid(), 'arrived_at' => now()->subHour(), 'is_deleted' => false,
        ]);
    }
}
