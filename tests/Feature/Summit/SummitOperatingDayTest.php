<?php

namespace Tests\Feature\Summit;

use App\Services\Operations\RoomStatusService;
use Database\Seeders\CaseManagementSeeder;
use Database\Seeders\CommandCenterDemoSeeder;
use Database\Seeders\DemoTuningSeeder;
use Database\Seeders\RtdcSeeder;
use Database\Seeders\StaffingReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class SummitOperatingDayTest extends TestCase
{
    use RefreshDatabase;

    public function test_operating_day_reconciles_rooms_times_and_specialties_on_an_upgraded_demo(): void
    {
        $this->travelTo('2026-12-30 06:00:00');
        $location = DB::table('prod.locations')->insertGetId([
            'name' => 'Main OR', 'abbreviation' => 'MOR', 'type' => 'surgical', 'pos_type' => 'inpatient',
        ], 'location_id');
        foreach (range(1, 4) as $number) {
            $legacy = ['location_id' => $location, 'name' => "OR-$number", 'type' => 'OR', 'created_by' => 'system', 'modified_by' => 'system'];
            DB::table('prod.rooms')->insert([$legacy, $legacy]);
        }

        $otherSite = DB::table('prod.locations')->insertGetId([
            'name' => 'Second OR', 'abbreviation' => 'SOR', 'type' => 'surgical', 'pos_type' => 'inpatient',
        ], 'location_id');
        $otherRoom = DB::table('prod.rooms')->insertGetId([
            'location_id' => $otherSite, 'name' => 'OR-1', 'type' => 'OR', 'created_by' => 'system', 'modified_by' => 'system',
        ], 'room_id');

        $this->seed([RtdcSeeder::class, StaffingReferenceSeeder::class, CaseManagementSeeder::class, CommandCenterDemoSeeder::class, DemoTuningSeeder::class]);

        $this->assertDatabaseHas('prod.rooms', ['room_id' => $otherRoom, 'is_deleted' => false, 'active_status' => true]);
        $rooms = DB::table('prod.rooms')->where('location_id', $location)->where('type', 'OR')->where('active_status', true)->where('is_deleted', false)->pluck('name');
        $this->assertSame($rooms->count(), $rooms->unique()->count());
        $this->assertCount(20, $rooms);
        $this->assertSame(8, DB::table('prod.rooms')->where('created_by', 'system')->where('is_deleted', true)->count());
        $date = DB::table('prod.or_cases')->max('surgery_date');
        $this->assertSame('2026-12-30', $date);
        $this->assertBlockRecords($date);
        // An earlier generation may not have recorded a later case yet.
        $later = DB::table('prod.or_cases as c')->join('prod.rooms as r', 'r.room_id', 'c.room_id')
            ->where('r.name', 'CV-OR-1')->where('c.surgery_date', $date)
            ->orderByDesc('c.scheduled_start_time')->first(['c.case_id', 'c.scheduled_start_time']);
        DB::table('prod.or_logs')->where('case_id', $later->case_id)->update(['is_deleted' => true]);
        $board = app(RoomStatusService::class)->build();
        $room = collect($board['rooms'])->firstWhere('suiteName', 'CV-OR-1');
        $this->assertNotNull($room['currentCase']);
        $this->assertSame(date('H:i', strtotime($later->scheduled_start_time)), $room['nextCase']['startTime']);

        $cases = DB::table('prod.or_cases as c')
            ->join('prod.rooms as r', 'r.room_id', 'c.room_id')
            ->join('prod.case_statuses as s', 's.status_id', 'c.status_id')
            ->leftJoin('prod.or_logs as l', fn ($join) => $join->on('l.case_id', '=', 'c.case_id')->where('l.is_deleted', false))
            ->where('c.surgery_date', $date)->where('c.is_deleted', false)
            ->orderBy('c.scheduled_start_time')
            ->get(['r.name', 'c.scheduled_start_time', 'c.primary_surgeon_id', 'c.scheduled_duration', 's.code', 'l.primary_procedure',
                'l.or_in_time', 'l.procedure_start_time', 'l.procedure_end_time', 'l.or_out_time']);

        $operating = $cases->where('code', '<>', 'CANC');
        $this->assertEqualsCanonicalizing($rooms->all(), $operating->pluck('name')->unique()->all());
        $this->assertCount(2, $cases->where('code', 'CANC'));
        $this->assertTrue($cases->where('code', 'CANC')->every(fn ($c) => $c->or_in_time === null));
        $this->assertTrue($operating->every(fn ($c) => $c->code === 'SCHED'));

        $clock = strtotime("$date 10:30:00");
        $overruns = $turnovers = $busy = $withNext = 0;
        foreach ($operating->groupBy('name') as $room => $list) {
            $this->assertSame(1, $list->pluck('primary_surgeon_id')->unique()->count());
            $lastExit = null;
            foreach ($list as $case) {
                if ($case->or_in_time === null) {
                    $entry = strtotime($case->scheduled_start_time);
                    $this->assertGreaterThan($clock, $entry, $room);
                    $this->assertGreaterThan($lastExit ?? 0, $entry, $room);
                    $lastExit = $entry + $case->scheduled_duration * 60;

                    continue;
                }
                $entry = strtotime($case->or_in_time);
                $start = strtotime($case->procedure_start_time);
                $end = strtotime($case->procedure_end_time);
                $exit = strtotime($case->or_out_time);
                $this->assertTrue($entry < $start && $start < $end && $end < $exit, $room);
                if ($lastExit !== null) {
                    $this->assertGreaterThan($lastExit, $entry, "Cases overlap in $room");
                    if ($lastExit < $clock && $clock < $entry && $entry - $clock <= 45 * 60) {
                        $turnovers++;
                    }
                }
                if ($entry <= $clock && $clock <= $exit) {
                    $busy++;
                    if ($list->last() !== $case) {
                        $withNext++;
                    }
                    if ($clock < $end && ($clock - $start) / 60 > 1.15 * $case->scheduled_duration) {
                        $overruns++;
                    }
                }
                $lastExit = $exit;
            }
        }
        $this->assertSame($rooms->count(), $operating->pluck('primary_surgeon_id')->unique()->count());
        $this->assertGreaterThanOrEqual(2, $overruns);
        $this->assertGreaterThanOrEqual(1, $turnovers);
        $this->assertGreaterThanOrEqual(12, $busy);
        $this->assertSame($busy, $withNext);

        $this->assertTrue($operating->whereNotNull('or_in_time')->filter(fn ($c) => str_starts_with($c->name, 'CV-OR-'))
            ->every(fn ($c) => str_contains($c->primary_procedure, 'Valve') || str_contains($c->primary_procedure, 'Bypass')));
        foreach (['Carpal Tunnel Release' => 45, 'Knee Arthroscopy' => 90] as $procedure => $limit) {
            $examples = $operating->where('primary_procedure', $procedure);
            $this->assertNotEmpty($examples);
            $this->assertLessThanOrEqual($limit, $examples->max('scheduled_duration'));
        }
    }

    private function assertBlockRecords(string $date): void
    {
        $blocks = DB::table('prod.block_templates')->where('is_deleted', false);
        $this->assertSame(200, $blocks->count());
        $this->assertSame(100, (clone $blocks)->where('block_date', '>', $date)->count());
        $this->assertSame(0, DB::table('prod.block_utilization')->where('date', '>=', $date)->count(),
            'No measured usage before the first completed case or on upcoming days');

        $completed = DB::table('prod.block_utilization')->where('date', '<', $date)->get();
        $this->assertCount(80, $completed);
        $this->assertTrue($completed->every(fn ($row) => (float) $row->utilization_percentage === round(100 * $row->actual_minutes / $row->scheduled_minutes, 2)
        ));
        $this->assertFalse(DB::table('prod.or_cases as c')
            ->join('prod.block_templates as b', function ($join) {
                $join->on('c.room_id', 'b.room_id')->on('c.surgery_date', 'b.block_date');
            })->join('prod.services as s', 'c.case_service_id', 's.service_id')
            ->join('prod.providers as p', 'c.primary_surgeon_id', 'p.provider_id')
            ->join('prod.specialties as sp', 'p.specialty_id', 'sp.specialty_id')
            ->whereColumn('c.primary_surgeon_id', '<>', 'b.surgeon_id')
            ->orWhereColumn('c.case_service_id', '<>', 'b.service_id')
            ->orWhereRaw("s.code <> 'SVC_' || sp.code")->exists(), 'The block, case and surgeon must share a specialty');
        $this->assertFalse(DB::table('prod.or_logs')->whereColumn('pacu_in_time', '<', 'or_out_time')->exists());
    }
}
