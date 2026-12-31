<?php

namespace Tests\Feature\Operations;

use App\Models\User;
use App\Services\Demo\Ancillary\AncillaryDemoScenarioService;
use App\Services\Demo\Ancillary\PathologyDemoGenerator;
use App\Services\Demo\DemoClock;
use App\Services\Operations\CaseManagementService;
use App\Services\Operations\RoomStatusService;
use Database\Seeders\AncillaryReferenceSeeder;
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

    public function test_both_boards_agree_on_rooms_in_use_and_on_which_case_is_running_over(): void
    {
        // 09:30 New York on the replayed day: room 1 is on time, room 2 has run over,
        // room 3 has finished, and room 1 has a later case waiting.
        $this->travelTo('2026-12-23T14:30:00Z');
        $day = '2026-12-20';
        $at = '2026-12-20 18:00:00';
        $onTime = $this->caseOn($day, $at, room: 1, in: '08:00', out: '10:00', duration: 120);
        $late = $this->caseOn($day, $at, room: 2, in: '07:30', out: '10:30', duration: 60);
        $done = $this->caseOn($day, $at, room: 3, in: '07:00', out: '08:30', duration: 90);
        $later = $this->caseOn($day, $at, room: 1, in: '11:00', out: '12:00', duration: 60);

        $rooms = collect(app(RoomStatusService::class)->build()['rooms'])->keyBy('number');
        $board = app(CaseManagementService::class)->getData();
        $cases = collect($board['mockProcedures'])->keyBy('id');

        $this->assertSame(['in_progress', 'delayed', 'available'], [$rooms[1]['status'], $rooms[2]['status'], $rooms[3]['status']]);
        $this->assertSame(60, $rooms[2]['delayMin']);
        $this->assertSame(
            ['Procedure', 'Procedure', 'Recovery', 'Pre-Op'],
            [$cases[$onTime]['phase'], $cases[$late]['phase'], $cases[$done]['phase'], $cases[$later]['phase']],
        );
        $this->assertSame(['In Progress', 'Delayed', 'Completed', 'Pre-Op'], [$cases[$onTime]['status'], $cases[$late]['status'], $cases[$done]['status'], $cases[$later]['status']]);
        $this->assertSame([75, 99, 100, 0], [$cases[$onTime]['journey'], $cases[$late]['journey'], $cases[$done]['journey'], $cases[$later]['journey']]);

        // One count of rooms in use, whichever board is read.
        $inUseOnRoomBoard = $rooms->whereIn('status', ['in_progress', 'delayed'])->count();
        $this->assertSame(2, $inUseOnRoomBoard);
        $this->assertSame($inUseOnRoomBoard, array_sum(array_column($board['locations'], 'inUse')));
        $this->assertSame(['inProgress' => 1, 'delayed' => 1, 'completed' => 1, 'preOp' => 1], array_intersect_key($board['stats'], array_flip(['inProgress', 'delayed', 'completed', 'preOp'])));

        // A busy room shows what follows it, and names only the recorded surgeon.
        $this->assertSame('11:00', $rooms[1]['nextCase']['startTime']);
        $this->assertSame([['name' => 'Dr Recorded', 'role' => 'Surgeon']], $rooms[1]['currentCase']['staff']);
        $this->assertSame([], $rooms[1]['currentCase']['resources']);
    }

    public function test_month_end_replay_uses_the_local_date_and_the_displayed_clock_for_both_boards(): void
    {
        $at = '2026-12-30 16:00:00';
        $previous = $this->caseOn('2026-12-30', $at, room: 1, in: '10:00', out: '11:30', duration: 90);
        $morning = $this->caseOn('2026-12-31', $at, room: 2, in: '08:45', out: '09:45', duration: 60, logged: false);
        $midday = $this->caseOn('2026-12-31', $at, room: 3, in: '10:00', out: '11:30', duration: 90, logged: false);
        $this->caseOn('2026-12-31', $at, room: 4, in: '13:00', out: '15:00', duration: 120);

        foreach ([
            ['2026-12-31T00:30:00Z', '2026-12-30', '10:30', 1, $previous],
            ['2026-12-31T14:00:00Z', '2026-12-31', '09:00', 2, $morning],
            ['2027-01-01T00:30:00Z', '2026-12-31', '10:30', 3, $midday],
        ] as [$utc, $date, $time, $room, $case]) {
            $this->travelTo($utc);
            $rooms = app(RoomStatusService::class)->build();
            $board = app(CaseManagementService::class)->getData();
            $this->assertSame($date, $rooms['operatingDay'], $utc);
            $this->assertSame($date, $board['operatingDay'], $utc);
            $this->assertStringContainsString("{$date} {$time} America/New_York", $rooms['source']['label']);
            $this->assertSame($rooms['source']['label'], $board['source']['label']);
            $this->assertSame([$room], collect($rooms['rooms'])->whereNotNull('currentCase')->pluck('number')->all());
            $this->assertSame([$case], collect($board['mockProcedures'])->where('phase', 'Procedure')->pluck('id')->all());
        }
    }

    public function test_a_day_with_no_recorded_room_times_is_replayed_from_its_schedule(): void
    {
        // Just after midnight the newest seeded day has no room times yet.
        // Both boards replay its schedule at the off-hours clock (10:30)
        // instead of showing every room idle.
        $day = '2026-12-31';
        $this->travelTo('2026-12-31T00:37:00Z');
        $at = '2026-12-31 00:10:00';
        $running = $this->caseOn($day, $at, room: 1, in: '10:00', out: '11:30', duration: 90, logged: false);
        $this->caseOn($day, $at, room: 2, in: '13:00', out: '14:00', duration: 60, logged: false);
        $this->caseOn($day, $at, room: 3, in: '07:30', out: '09:00', duration: 90, logged: false);

        $rooms = collect(app(RoomStatusService::class)->build()['rooms'])->keyBy('number');
        $cases = app(CaseManagementService::class)->getData();

        $this->assertSame(['in_progress', 'available', 'available'], [$rooms[1]['status'], $rooms[2]['status'], $rooms[3]['status']]);
        $this->assertSame('Procedure not recorded', $rooms[1]['currentCase']['procedure']);

        $phases = collect($cases['mockProcedures'])->pluck('phase', 'id');
        $this->assertSame('Procedure', $phases[$running]);
        $this->assertSame(1, $cases['stats']['inProgress']);
        $this->assertEquals(['Procedure' => 1, 'Pre-Op' => 1, 'Recovery' => 1], $phases->countBy()->all());
    }

    public function test_a_cancelled_case_is_never_in_a_room_on_either_board(): void
    {
        $day = '2026-12-31';
        $this->travelTo('2026-12-31T00:30:00Z');
        $at = '2026-12-31 00:10:00';
        DB::table('prod.case_statuses')->updateOrInsert(['status_id' => 5], ['name' => 'Cancelled', 'code' => 'CANC', 'is_deleted' => false]);
        // Scheduled across the off-hours clock (10:30), with no recorded room times.
        $cancelled = $this->caseOn($day, $at, room: 1, in: '10:00', out: '11:30', duration: 90, logged: false);
        DB::table('prod.or_cases')->where('case_id', $cancelled)->update(['status_id' => 5]);
        $kept = $this->caseOn($day, $at, room: 2, in: '10:00', out: '11:30', duration: 90, logged: false);

        $rooms = collect(app(RoomStatusService::class)->build()['rooms'])->keyBy('number');
        $cases = app(CaseManagementService::class)->getData();

        $this->assertSame(['available', 'in_progress'], [$rooms[1]['status'], $rooms[2]['status']]);
        $this->assertSame([$kept], array_column($cases['mockProcedures'], 'id'));
        $this->assertSame(1, $cases['stats']['inProgress']);
    }

    public function test_overnight_and_frozen_pathology_exclude_the_cancelled_case_at_utc_midnight(): void
    {
        $this->travelTo('2027-01-01T00:30:00Z');
        $this->seed(AncillaryReferenceSeeder::class);
        $day = '2026-12-31';
        $at = '2026-12-31 16:00:00';
        $this->caseOn($day, $at, room: 1, in: '08:00', out: '09:00', duration: 60);
        $cancelled = $this->caseOn($day, $at, room: 2, in: '10:00', out: '11:30', duration: 90, logged: false);
        $later = $this->caseOn($day, $at, room: 3, in: '13:00', out: '14:00', duration: 60, logged: false);
        DB::table('prod.case_statuses')->updateOrInsert(['status_id' => 5], ['name' => 'Cancelled', 'code' => 'CANC', 'is_deleted' => false]);
        DB::table('prod.or_cases')->where('case_id', $cancelled)->update(['status_id' => 5]);

        $rooms = app(RoomStatusService::class)->build();
        $board = app(CaseManagementService::class)->getData();
        $this->assertStringContainsString('2026-12-31 10:30', $rooms['source']['label']);
        $this->assertSame(0, collect($rooms['rooms'])->whereNotNull('currentCase')->count());
        $this->assertSame(0, array_sum(array_column($board['locations'], 'inUse')));
        $this->assertSame(0, $board['stats']['inProgress'] + $board['stats']['delayed']);
        $this->assertNotContains($cancelled, array_column($board['mockProcedures'], 'id'));
        $this->assertContains($later, array_column($board['mockProcedures'], 'id'));

        app(PathologyDemoGenerator::class)->refresh(new DemoClock, AncillaryDemoScenarioService::OWNER);
        $frozen = DB::table('prod.ap_cases')->where('case_type', 'frozen_section')->pluck('case_id');
        $this->assertCount(2, $frozen);
        $linked = DB::table('prod.ap_cases')->where('demo_owner', AncillaryDemoScenarioService::OWNER)->pluck('case_id');
        $this->assertCount(6, $linked);
        $this->assertNotContains($cancelled, $linked);
        $this->assertDatabaseHas('prod.or_cases', ['case_id' => $cancelled, 'status_id' => 5]);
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

    private function caseOn(string $date, string $recordedAt, int $room = 1, string $in = '08:00', string $out = '10:00', int $duration = 120, bool $logged = true): int
    {
        $stamps = ['created_at' => $recordedAt, 'updated_at' => $recordedAt];
        DB::table('prod.locations')->updateOrInsert(['location_id' => 1], ['name' => 'Main OR', 'abbreviation' => 'MOR', 'type' => 'OR', 'pos_type' => 'inpatient', 'active_status' => true, 'is_deleted' => false] + $stamps);
        DB::table('prod.rooms')->updateOrInsert(['room_id' => $room], ['location_id' => 1, 'name' => "OR {$room}", 'type' => 'OR', 'active_status' => true, 'is_deleted' => false] + $stamps);
        DB::table('prod.specialties')->updateOrInsert(['specialty_id' => 1], ['name' => 'General Surgery', 'code' => 'GS', 'is_deleted' => false]);
        DB::table('prod.providers')->updateOrInsert(['provider_id' => 1], ['npi' => '1234567890', 'name' => 'Dr Recorded', 'specialty_id' => 1, 'type' => 'surgeon', 'is_deleted' => false]);
        DB::table('prod.services')->updateOrInsert(['service_id' => 1], ['name' => 'General Surgery', 'code' => 'GEN', 'is_deleted' => false]);
        DB::table('prod.asa_ratings')->updateOrInsert(['asa_id' => 1], ['name' => 'ASA I', 'code' => '1', 'is_deleted' => false]);
        DB::table('prod.case_classes')->updateOrInsert(['case_class_id' => 1], ['name' => 'Elective', 'code' => 'EL', 'is_deleted' => false]);
        DB::table('prod.case_types')->updateOrInsert(['case_type_id' => 1], ['name' => 'Inpatient', 'code' => 'IP', 'is_deleted' => false]);
        DB::table('prod.patient_classes')->updateOrInsert(['patient_class_id' => 1], ['name' => 'Inpatient', 'code' => 'IP', 'is_deleted' => false]);
        DB::table('prod.case_statuses')->updateOrInsert(['status_id' => 1], ['name' => 'Completed', 'code' => 'COMP', 'is_deleted' => false]);

        $caseId = DB::table('prod.or_cases')->insertGetId([
            'patient_id' => 'SIM0001', 'surgery_date' => $date, 'room_id' => $room, 'location_id' => 1,
            'primary_surgeon_id' => 1, 'case_service_id' => 1, 'scheduled_start_time' => "{$date} {$in}:00",
            'scheduled_duration' => $duration, 'record_create_date' => $recordedAt, 'status_id' => 1, 'asa_rating_id' => 1,
            'case_type_id' => 1, 'case_class_id' => 1, 'patient_class_id' => 1, 'is_deleted' => false,
        ] + $stamps, 'case_id');
        if (! $logged) {
            return $caseId;
        }
        DB::table('prod.or_logs')->insert([
            'case_id' => $caseId, 'tracking_date' => $date, 'primary_procedure' => 'Laparoscopic cholecystectomy',
            'or_in_time' => "{$date} {$in}:00", 'or_out_time' => "{$date} {$out}:00", 'is_deleted' => false,
        ] + $stamps);

        return $caseId;
    }
}
