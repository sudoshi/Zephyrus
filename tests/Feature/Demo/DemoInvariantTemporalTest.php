<?php

namespace Tests\Feature\Demo;

use App\Services\Demo\DemoClock;
use App\Services\Demo\DemoInvariantService;
use App\Services\Demo\DemoRefreshCoordinator;
use App\Services\PatientFlow\PatientFlowOccupancyHistoryService;
use Carbon\CarbonImmutable;
use Database\Seeders\AncillaryReferenceSeeder;
use Database\Seeders\CaseManagementSeeder;
use Database\Seeders\StaffingReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DemoInvariantTemporalTest extends TestCase
{
    use RefreshDatabase;

    public function test_refresh_preserves_unlinked_history_and_warns_about_existing_future_captures(): void
    {
        $clock = new DemoClock('2026-12-31T12:02:00Z');
        $this->travelTo($clock->anchor());
        $this->seed([StaffingReferenceSeeder::class, CaseManagementSeeder::class, AncillaryReferenceSeeder::class]);
        $this->seedEvent($clock->anchor()->subHours(6));
        // Every row belongs to hourly capture or backfill. The sample spans the
        // preceding 24 hours as well as an already displaced future cohort.
        DB::statement(<<<'SQL'
            WITH spaces AS (
                INSERT INTO hosp_space.facility_spaces (space_code, space_name, space_category, status)
                SELECT 'HOUR-' || n, 'Test space ' || n, 'support', 'planned' FROM generate_series(1, 8) n
                RETURNING facility_space_id
            )
            INSERT INTO flow_core.occupancy_snapshots (snapshot_at, facility_space_id, active_patient_count)
            SELECT ?::timestamptz + h * interval '1 hour', facility_space_id, 3
            FROM spaces CROSS JOIN generate_series(-32, 48) h
            SQL, [$clock->anchor()->startOfHour()->toIso8601String()]);
        $rows = fn () => DB::table('flow_core.occupancy_snapshots')->orderBy('occupancy_snapshot_id')->get();
        $history = fn () => app(PatientFlowOccupancyHistoryService::class)
            ->history([], 'executive', ['limit' => 500])['history'];
        $before = $rows();
        $window = $history();
        $this->assertCount(8 * 24, $window);
        $this->assertCount(0, $before->whereNotNull('generated_from_event_id'));

        $result = app(DemoRefreshCoordinator::class)->refresh($clock);
        $this->assertTrue($result['published'], $result['error'] ?? '');
        $this->assertDatabaseHas('flow_core.flow_events', ['flow_event_id' => 'test-flow-anchor', 'occurred_at' => $clock->anchor()]);
        $this->assertEquals($before, $rows());
        $this->assertSame($window, $history());
        $ledger = DB::table('ops.demo_refresh_runs')->where('refresh_id', $result['refreshId'])->first();
        $this->assertSame('passed', $ledger->status);
        $summary = json_decode($ledger->invariant_results, true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(0, $summary['criticalFailed']);
        $this->assertGreaterThanOrEqual(1, $summary['warningFailed']);
        $this->assertSame(8 * 48, $summary['legacyFutureOccupancy']['count']);
        $this->assertSame('2027-01-02T12:00:00+00:00', $summary['legacyFutureOccupancy']['maxSnapshotAt']);
    }

    public function test_an_event_checkpoint_pushed_one_second_beyond_the_anchor_rolls_back_before_seeding(): void
    {
        $clock = new DemoClock('2026-12-31T12:02:00Z');
        $latest = $clock->anchor()->subHours(6);
        $this->seedEvent($latest);
        $space = $this->space();
        DB::table('flow_core.occupancy_snapshots')->insert([
            'snapshot_at' => $latest->addSecond(), 'facility_space_id' => $space,
            'active_patient_count' => 5, 'generated_from_event_id' => 'test-flow-anchor',
        ]);

        $result = app(DemoRefreshCoordinator::class)->refresh($clock);
        $this->assertFalse($result['published']);
        $this->assertSame(['flow'], array_column($result['domains'], 'domain'));
        $this->assertSame(['temporal.occupancy_not_in_future'], $result['invariants']['criticalKeys']);
        $this->assertDatabaseHas('ops.demo_refresh_runs', ['refresh_id' => $result['refreshId'], 'status' => 'failed']);
        $this->assertDatabaseHas('flow_core.flow_events', ['flow_event_id' => 'test-flow-anchor', 'occurred_at' => $latest]);
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', ['snapshot_at' => $latest->addSecond()]);
    }

    public function test_future_check_is_strict_and_detects_a_changed_capture_even_if_count_and_max_stay_the_same(): void
    {
        $clock = new DemoClock('2026-12-31T12:02:00Z');
        $space = $this->space();
        foreach ([0, 2, 8] as $hours) {
            DB::table('flow_core.occupancy_snapshots')->insert([
                'snapshot_at' => $clock->anchor()->addHours($hours), 'facility_space_id' => $space,
                'active_patient_count' => 3,
            ]);
        }
        $checks = app(DemoInvariantService::class);
        $baseline = $checks->futureCaptureTimes($clock);
        $this->assertCount(2, $baseline);
        $initial = collect($checks->run($clock))->keyBy('key');
        $this->assertTrue($initial['temporal.occupancy_not_in_future']['passed']);
        $this->assertSame('warning', $initial['temporal.legacy_future_occupancy']['severity']);
        $this->assertFalse($initial['temporal.legacy_future_occupancy']['passed']);

        DB::table('flow_core.occupancy_snapshots')->where('snapshot_at', $clock->anchor()->addHours(2))
            ->update(['snapshot_at' => $clock->anchor()->addHours(3)]);
        $findings = collect($checks->run($clock, $baseline))->keyBy('key');
        $this->assertSame('critical', $findings['temporal.occupancy_not_in_future']['severity']);
        $this->assertFalse($findings['temporal.occupancy_not_in_future']['passed']);
    }

    public function test_a_new_future_capture_is_critical_until_the_clock_reaches_its_recorded_time(): void
    {
        $clock = new DemoClock('2026-12-31T12:02:00Z');
        $checks = app(DemoInvariantService::class);
        $before = $checks->futureCaptureTimes($clock);
        $this->assertSame([], $before);
        $at = $clock->anchor()->addSecond();
        DB::table('flow_core.occupancy_snapshots')->insert([
            'snapshot_at' => $at, 'facility_space_id' => $this->space(), 'active_patient_count' => 2,
        ]);
        $this->assertFalse($checks->passed($checks->occupancyFindings($clock, $before)));
        $this->assertTrue($checks->passed($checks->occupancyFindings($clock)));
        $this->assertSame([], $checks->futureCaptureTimes(new DemoClock($at)));
        $this->assertTrue(collect($checks->occupancyFindings(new DemoClock($at)))->every('passed'));
    }

    private function seedEvent(CarbonImmutable $at): void
    {
        DB::table('flow_core.patient_identities')->insert([
            'patient_ref' => 'sim-anchor', 'patient_display_ref' => 'sim-anchor', 'identifier_hash' => 'synthetic',
        ]);
        DB::table('flow_core.flow_events')->insert([
            'flow_event_id' => 'test-flow-anchor', 'event_category' => 'movement', 'event_type' => 'transfer',
            'patient_ref' => 'sim-anchor', 'patient_display_ref' => 'sim-anchor',
            'occurred_at' => $at, 'recorded_at' => $at,
        ]);
    }

    private function space(): int
    {
        return DB::table('hosp_space.facility_spaces')->insertGetId([
            'space_code' => 'TEST-ANCHOR', 'space_name' => 'Test space',
            'space_category' => 'support', 'status' => 'planned',
        ], 'facility_space_id');
    }

    public function test_expected_discharge_date_is_compared_as_a_calendar_date(): void
    {
        $anchor = CarbonImmutable::parse('2026-07-12T20:00:00Z');
        $unitId = DB::table('prod.units')->insertGetId([
            'name' => 'Temporal invariant unit',
            'abbreviation' => 'TIU',
            'type' => 'med_surg',
            'is_deleted' => false,
            'created_at' => $anchor,
            'updated_at' => $anchor,
        ], 'unit_id');

        DB::table('prod.encounters')->insert([
            'patient_ref' => 'same-day-target',
            'unit_id' => $unitId,
            'status' => 'active',
            'admitted_at' => $anchor->subHours(8),
            'expected_discharge_date' => $anchor->toDateString(),
            'is_deleted' => false,
            'created_at' => $anchor,
            'updated_at' => $anchor,
        ]);

        $finding = collect(app(DemoInvariantService::class)->run(new DemoClock($anchor)))
            ->firstWhere('key', 'temporal.discharge_after_admit');

        $this->assertTrue($finding['passed']);
        $this->assertSame('0 encounters discharge-before-admit', $finding['observed']);

        DB::table('prod.encounters')->where('patient_ref', 'same-day-target')->update([
            'expected_discharge_date' => $anchor->subDay()->toDateString(),
        ]);

        $finding = collect(app(DemoInvariantService::class)->run(new DemoClock($anchor)))
            ->firstWhere('key', 'temporal.discharge_after_admit');

        $this->assertFalse($finding['passed']);
        $this->assertSame('1 encounters discharge-before-admit', $finding['observed']);
    }
}
