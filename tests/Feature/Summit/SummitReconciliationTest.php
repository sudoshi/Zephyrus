<?php

namespace Tests\Feature\Summit;

use App\Models\Bed;
use App\Models\CensusSnapshot;
use App\Models\Unit;
use App\Security\ClinicalPayloads\ClinicalPayloadStore;
use App\Services\Dashboard\EdDashboardService;
use App\Services\Dashboard\RtdcDashboardService;
use App\Services\Demo\DemoClock;
use App\Services\Demo\DemoRefreshCoordinator;
use App\Services\Demo\FacilityTime;
use App\Services\Ed\EdStaffingPlan;
use App\Services\Ed\WaitTimeService;
use App\Services\Operations\CaseManagementService;
use App\Services\Operations\RoomStatusService;
use App\Services\Rtdc\BedTrackingService;
use App\Services\Rtdc\HouseCensusService;
use App\Support\Hospital\HospitalManifest;
use Carbon\CarbonImmutable;
use Database\Seeders\AncillaryReferenceSeeder;
use Database\Seeders\CaseManagementSeeder;
use Database\Seeders\CommandCenterDemoSeeder;
use Database\Seeders\DemoTuningSeeder;
use Database\Seeders\RtdcSeeder;
use Database\Seeders\StaffingReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\Scenario\CommittedScenarioState;
use Tests\TestCase;

class SummitReconciliationTest extends TestCase
{
    use RefreshDatabase;

    public function test_local_shift_date_across_calendar_and_dst_boundaries(): void
    {
        foreach (['2027-01-01T04:30:00Z' => ['night', '2026-12-31'], '2027-03-14T07:30:00Z' => ['night', '2027-03-13'], '2027-11-07T06:30:00Z' => ['night', '2027-11-06'], '2027-03-14T11:00:00Z' => ['day', '2027-03-14']] as $utc => $expected) {
            $this->assertSame($expected, FacilityTime::shift(CarbonImmutable::parse($utc)));
        }
    }

    public function test_partial_snapshot_falls_back_per_unit_and_excludes_retired_beds(): void
    {
        foreach (['A', 'B', 'retired'] as $name) {
            $unit = Unit::create(['name' => $name, 'type' => 'med_surg', 'staffed_bed_count' => 1, 'ratio_floor' => 4, 'is_deleted' => $name === 'retired']);
            Bed::create(['label' => $name, 'unit_id' => $unit->unit_id, 'status' => 'available']);
            if ($name !== 'B') {
                CensusSnapshot::create(['unit_id' => $unit->unit_id, 'captured_at' => now(), 'staffed_beds' => 1, 'occupied' => 0, 'blocked' => 0, 'available' => 1]);
            }
        }
        $this->assertSame(2, app(HouseCensusService::class)->houseTotals()['available']);
        $this->assertSame(2, app(BedTrackingService::class)->build()['bedMetrics']['available']);
    }

    public function test_failed_payload_preflight_preserves_inventory(): void
    {
        $this->mock(ClinicalPayloadStore::class)
            ->shouldReceive('readiness')->once()->andReturn(['status' => 'unavailable', 'errorCode' => 'test_unavailable']);
        $result = app(DemoRefreshCoordinator::class)->refresh(new DemoClock);
        $this->assertFalse($result['published']);
        $this->assertSame(0, Unit::count());
        $this->assertStringContainsString('test_unavailable', $result['error']);
    }

    public function test_refresh_publishes_a_coherent_synthetic_anchor(): void
    {
        $this->seed([StaffingReferenceSeeder::class, CaseManagementSeeder::class, AncillaryReferenceSeeder::class]);
        $clock = new DemoClock('2026-12-29T17:30:00Z');
        $result = app(DemoRefreshCoordinator::class)->refresh($clock);
        $this->assertTrue($result['published'], json_encode([$result['error'], array_column($result['domains'], 'error')]));
        $this->assertSame('2026-12-29 17:30:00', DB::table('prod.census_snapshots')->max('captured_at'));
        $initial = app(HouseCensusService::class)->houseTotals();
        $next = new DemoClock('2027-05-29T17:30:00Z');
        $coordinator = app(DemoRefreshCoordinator::class);
        foreach ([$clock, $next] as $anchor) {
            // A real refresh starts after the preceding publication committed.
            // Avoid carrying thousands of old row versions and nested savepoints
            // through every replay. The scenario guard resets the disposable
            // database before another test can inherit this committed fixture.
            CommittedScenarioState::$activeClass = static::class;
            DB::commit();
            DB::statement('VACUUM ANALYZE');
            DB::beginTransaction();
            $attempt = $coordinator->refresh($anchor);
            $this->assertTrue($attempt['published'], json_encode([$attempt['error'], array_column($attempt['domains'], 'error')]));
            $this->assertSame($initial, app(HouseCensusService::class)->houseTotals());
            $this->assertFalse(DB::table('prod.encounters')->where('created_by', 'demo-tuning')->where('status', 'active')
                ->where('admitted_at', '<', $anchor->anchor()->subDays(7))->exists());
            $this->assertSame(24, DB::table('prod.census_snapshots')->where('captured_at', $anchor->anchor())->count());
            $this->assertSame(16, Bed::where('bed_type', 'reserve')->count());
        }
    }

    public function test_roster_preserves_reserve_and_separates_throughput(): void
    {
        $this->seed(RtdcSeeder::class);
        $this->seed(RtdcSeeder::class);
        $ed = Unit::where('type', 'ed')->firstOrFail();
        $this->assertSame(50, (int) $ed->staffed_bed_count);
        $this->assertSame(148, app(HospitalManifest::class)->unit('ED')['daily_throughput']);
        $this->assertSame(50, Bed::where('unit_id', $ed->unit_id)->where('is_deleted', false)->count());
        $this->assertSame(16, Bed::where('bed_type', 'reserve')->where('is_deleted', false)->where('status', 'blocked')->count());
        $this->assertSame(500, app(BedTrackingService::class)->build()['bedMetrics']['total-beds']);
        $this->assertSame(500, app(HouseCensusService::class)->houseTotals()['available']);
    }

    public function test_preopening_replay_has_a_logged_procedure_for_the_frozen_section(): void
    {
        $this->travelTo(Carbon::parse('2026-12-30T09:15:00Z'));
        $this->seed([RtdcSeeder::class, StaffingReferenceSeeder::class, CaseManagementSeeder::class, CommandCenterDemoSeeder::class]);
        $rooms = app(RoomStatusService::class)->build();
        $cases = app(CaseManagementService::class)->getData();
        $this->assertStringContainsString('10:30', $rooms['source']['label']);
        $this->assertSame($rooms['source']['label'], $cases['source']['label']);
        $active = collect($rooms['rooms'])->whereNotNull('currentCase')->count();
        $this->assertGreaterThan(0, $active);
        $this->assertSame($active, array_sum(array_column($cases['locations'], 'inUse')));
    }

    public function test_snapshots_match_final_inventory_after_replay(): void
    {
        $this->seed(RtdcSeeder::class);
        $this->seed(StaffingReferenceSeeder::class);
        $this->travelTo(Carbon::parse('2026-12-30T17:15:00Z'));
        $this->seed(CommandCenterDemoSeeder::class);
        $this->seed(DemoTuningSeeder::class);
        $rooms = app(RoomStatusService::class)->build();
        $cases = app(CaseManagementService::class)->getData();
        $this->assertSame($rooms['operatingDay'], $cases['operatingDay']);
        $this->assertSame(collect($rooms['rooms'])->whereNotNull('currentCase')->count(), array_sum(array_column($cases['locations'], 'inUse')));
        $this->assertSame($rooms['source']['label'], $cases['source']['label']);
        $this->assertStringContainsString('replay', $rooms['source']['label']);
        $ed = app(EdDashboardService::class)->build()['edMetrics'];
        $this->assertSame(50, $ed['currentStatus']['capacity']);
        $this->assertGreaterThan(0, $ed['resources']['beds']['occupied']);
        $this->assertSame(50, array_sum(array_intersect_key($ed['resources']['beds'], array_flip(['occupied', 'available', 'cleaning']))));
        $this->assertSame(app(WaitTimeService::class)->build()['kpis']['lengthOfStay']['value'], $ed['waitTimes']['current']['doorToDeparture']);
        $this->assertSame(app(EdStaffingPlan::class)->covering(now())['rn'], $ed['staffing']['current']['nurses']);
        $house = app(HouseCensusService::class)->houseTotals();
        $tracking = app(BedTrackingService::class)->build()['bedMetrics'];
        $dashboard = app(RtdcDashboardService::class)->build()['capacityData']['summary'];
        $this->assertSame(500, $dashboard['totalBeds']);
        $this->assertSame(500, $tracking['total-beds']);
        foreach (['occupied', 'available', 'blocked'] as $key) {
            $this->assertSame($house[$key], $tracking[$key], $key);
        }
        $this->assertSame($tracking['pend-admit'], $dashboard['pendingTotal']);
        $this->assertSame($tracking['pend-discharge'], $dashboard['expectedDischarges']['today']);
        $this->assertSame(500, $tracking['available'] + $tracking['occupied'] + $tracking['blocked'] + $tracking['turnover']);
    }
}
