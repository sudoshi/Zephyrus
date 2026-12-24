<?php

namespace Tests\Feature\Operations;

use App\Models\User;
use App\Services\Operations\CaseManagementService;
use App\Services\Operations\RoomStatusService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Both perioperative boards project a seeded operating day through a simulated
 * clock. The payload has to say so, and must not name staff the source never
 * recorded.
 */
final class PerioperativeBoardSourceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(User::factory()->create(['must_change_password' => false]));
    }

    public function test_an_unfed_board_reports_a_missing_source_instead_of_a_quiet_day(): void
    {
        foreach ([app(CaseManagementService::class)->getData(), app(RoomStatusService::class)->build()] as $payload) {
            $this->assertSame('missing', $payload['source']['status']);
            $this->assertTrue($payload['source']['synthetic']);
            $this->assertNull($payload['source']['last_observed_at']);
            $this->assertNull($payload['operatingDay']);
        }
    }

    public function test_boards_carry_the_source_time_and_operating_day_of_the_rows_they_project(): void
    {
        $this->travelTo('2026-12-23T12:00:00Z');
        $this->caseOn('2026-12-20', recordedAt: '2026-12-20 18:00:00');

        foreach ([app(CaseManagementService::class)->getData(), app(RoomStatusService::class)->build()] as $payload) {
            $this->assertTrue($payload['source']['synthetic']);
            $this->assertSame('stale', $payload['source']['status']);
            $this->assertStringStartsWith('2026-12-20T18:00:00', $payload['source']['last_observed_at']);
            $this->assertSame('2026-12-20', $payload['operatingDay']);
        }
    }

    public function test_case_rows_name_only_the_recorded_surgeon_and_never_invent_a_patient_name(): void
    {
        $caseId = $this->caseOn('2026-12-20', recordedAt: '2026-12-20 18:00:00');

        $case = app(CaseManagementService::class)->getData()['mockProcedures'][0];

        $this->assertSame("Case {$caseId}", $case['patient']);
        $this->assertSame([['name' => 'Dr Recorded', 'role' => 'Surgeon']], $case['staff']);
        $this->assertSame(['OR 1'], array_column($case['resources'], 'name'));
    }

    public function test_the_case_page_receives_its_source(): void
    {
        $this->get('/operations/cases')->assertOk()->assertInertia(
            fn (Assert $page) => $page->component('Operations/CaseManagement')
                ->has('procedures', 0)
                ->where('source.status', 'missing')
                ->where('source.synthetic', true)
                ->where('operatingDay', null),
        );
    }

    private function caseOn(string $date, string $recordedAt): int
    {
        $stamps = ['created_at' => $recordedAt, 'updated_at' => $recordedAt];
        DB::table('prod.locations')->insert(['location_id' => 1, 'name' => 'Main OR', 'abbreviation' => 'MOR', 'type' => 'OR', 'pos_type' => 'inpatient', 'active_status' => true, 'is_deleted' => false] + $stamps);
        DB::table('prod.rooms')->insert(['room_id' => 1, 'location_id' => 1, 'name' => 'OR 1', 'type' => 'OR', 'active_status' => true, 'is_deleted' => false] + $stamps);
        DB::table('prod.specialties')->updateOrInsert(['specialty_id' => 1], ['name' => 'General Surgery', 'code' => 'GS', 'is_deleted' => false]);
        DB::table('prod.providers')->updateOrInsert(['provider_id' => 1], ['npi' => '1234567890', 'name' => 'Dr Recorded', 'specialty_id' => 1, 'type' => 'surgeon', 'is_deleted' => false]);
        DB::table('prod.services')->updateOrInsert(['service_id' => 1], ['name' => 'General Surgery', 'code' => 'GEN', 'is_deleted' => false]);
        DB::table('prod.asa_ratings')->updateOrInsert(['asa_id' => 1], ['name' => 'ASA I', 'code' => '1', 'is_deleted' => false]);
        DB::table('prod.case_classes')->updateOrInsert(['case_class_id' => 1], ['name' => 'Elective', 'code' => 'EL', 'is_deleted' => false]);
        DB::table('prod.case_types')->updateOrInsert(['case_type_id' => 1], ['name' => 'Inpatient', 'code' => 'IP', 'is_deleted' => false]);
        DB::table('prod.patient_classes')->updateOrInsert(['patient_class_id' => 1], ['name' => 'Inpatient', 'code' => 'IP', 'is_deleted' => false]);
        DB::table('prod.case_statuses')->updateOrInsert(['status_id' => 1], ['name' => 'Completed', 'code' => 'COMP', 'is_deleted' => false]);

        $caseId = DB::table('prod.or_cases')->insertGetId([
            'patient_id' => 'SIM0001', 'surgery_date' => $date, 'room_id' => 1, 'location_id' => 1,
            'primary_surgeon_id' => 1, 'case_service_id' => 1, 'scheduled_start_time' => "{$date} 08:00:00",
            'scheduled_duration' => 120, 'record_create_date' => $recordedAt, 'status_id' => 1, 'asa_rating_id' => 1,
            'case_type_id' => 1, 'case_class_id' => 1, 'patient_class_id' => 1, 'is_deleted' => false,
        ] + $stamps, 'case_id');
        DB::table('prod.or_logs')->insert([
            'case_id' => $caseId, 'tracking_date' => $date, 'primary_procedure' => 'Laparoscopic cholecystectomy',
            'or_in_time' => "{$date} 08:00:00", 'or_out_time' => "{$date} 10:00:00", 'is_deleted' => false,
        ] + $stamps);

        return $caseId;
    }
}
