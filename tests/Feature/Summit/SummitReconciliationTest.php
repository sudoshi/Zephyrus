<?php

namespace Tests\Feature\Summit;

use App\Models\Bed;
use App\Models\CensusSnapshot;
use App\Models\Unit;
use App\Security\ClinicalPayloads\ClinicalPayloadStore;
use App\Services\Dashboard\EdDashboardService;
use App\Services\Dashboard\RtdcDashboardService;
use App\Services\Demo\DemoClock;
use App\Services\Demo\DemoInvariantService;
use App\Services\Demo\DemoRefreshCoordinator;
use App\Services\Demo\FacilityTime;
use App\Services\Ed\EdStaffingPlan;
use App\Services\Ed\ResourceManagementService;
use App\Services\Ed\WaitTimeService;
use App\Services\Lab\BloodBankReadinessService;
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
        $clock = new DemoClock('2026-12-31T00:30:00Z');
        $result = app(DemoRefreshCoordinator::class)->refresh($clock);
        $this->assertTrue($result['published'], json_encode([$result['error'], array_column($result['domains'], 'error')]));
        $this->assertSame('2026-12-31 00:30:00', DB::table('prod.census_snapshots')->max('captured_at'));
        $initial = app(HouseCensusService::class)->houseTotals();
        $next = new DemoClock('2027-05-31T14:00:00Z');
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
            $this->travelTo($anchor->anchor());
            $attempt = $coordinator->refresh($anchor);
            $this->assertTrue($attempt['published'], json_encode([$attempt['error'], array_column($attempt['domains'], 'error')]));
            $this->assertSame($initial, app(HouseCensusService::class)->houseTotals());
            $board = app(CaseManagementService::class)->getData();
            $this->assertSame(FacilityTime::today(), $board['operatingDay']);
            $timers = collect($board['mockProcedures'])->whereNotNull('frozenSectionTimer');
            $this->assertCount(1, $timers);
            $this->assertSame('Procedure', $timers->first()['phase']);
            $blood = app(BloodBankReadinessService::class)->build();
            $this->assertSame($board['operatingDay'], $blood['operatingDate']);
            $this->assertSame('fresh', $blood['freshness']['status']);
            $this->assertSame('normal', $blood['state']);
            $gates = collect($blood['data']);
            $this->assertSame(6, $gates->where('required', true)->sum('requestCount'));
            $this->assertTrue($gates->where('required', true)->every(fn ($gate) => $gate['freshness']['status'] === 'fresh'));
            $this->assertNotEmpty($gates->where('state', 'not_applicable'));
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

    public function test_ed_resource_snapshot_reconciles_legacy_throughput_and_current_bay_states(): void
    {
        $this->travelTo(Carbon::parse('2026-12-30T17:15:48Z'));
        $this->seed(RtdcSeeder::class);
        $unit = Unit::where('type', 'ed')->firstOrFail();
        $unit->update(['staffed_bed_count' => 148]);
        for ($i = 51; $i <= 148; $i++) {
            Bed::create(['unit_id' => $unit->unit_id, 'label' => "ED-$i", 'status' => 'available']);
        }
        $live = Bed::where('unit_id', $unit->unit_id)->where('is_deleted', false);
        $ids = (clone $live)->orderByDesc('bed_id')->limit(30)->pluck('bed_id');
        Bed::whereIn('bed_id', $ids->take(27))->update(['status' => 'occupied']);
        Bed::whereIn('bed_id', $ids->slice(27, 2))->update(['status' => 'blocked']);
        Bed::where('bed_id', $ids->last())->update(['status' => 'dirty']);
        CensusSnapshot::create([
            'unit_id' => $unit->unit_id, 'captured_at' => now()->subSeconds(7), 'staffed_beds' => 148,
            'occupied' => 27, 'available' => 148, 'blocked' => 2,
        ]);

        app(RtdcSeeder::class)->syncInventory();
        app(DemoTuningSeeder::class)->captureCensus();
        $this->assertSame(50, $live->count());
        $this->assertSame(50, (int) $unit->refresh()->staffed_bed_count);
        $snapshot = CensusSnapshot::where('unit_id', $unit->unit_id)->latest('captured_at')->firstOrFail();
        $this->assertTrue($snapshot->captured_at->equalTo(now()));
        $this->assertSame([50, 27, 20, 2], array_values($snapshot->only(['staffed_beds', 'occupied', 'available', 'blocked'])));
        $summary = app(ResourceManagementService::class)->build()['summary'];
        $free = $summary['availableBeds'];
        $this->assertSame(27, $summary['occupancy']['occupied']);
        $this->assertSame(50, $summary['occupancy']['total']);
        $this->assertSame([20, 2, 1], [$free['value'], $free['blocked'], $free['cleaning']]);

        $check = fn () => collect(app(DemoInvariantService::class)->run(new DemoClock))
            ->firstWhere('key', 'capacity.ed_snapshot_reconciles');
        $this->assertTrue($check()['passed']);
        $snapshot->update(['available' => 148]);
        $broken = $check();
        $this->assertFalse($broken['passed']);
        $this->assertSame('critical', $broken['severity']);
        // An apparently balanced total can still misstate the live bed mix.
        $snapshot->update(['available' => 21, 'occupied' => 26]);
        $this->assertFalse($check()['passed']);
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

        // The browser fixture stops here. Its first census must already
        // reflect the active visits in treatment, before the tuning pass.
        $edUnit = Unit::where('type', 'ed')->where('is_deleted', false)->sole();
        $inTreatment = DB::table('prod.ed_visits')->where('is_deleted', false)
            ->whereNull('departed_at')->where('provider_seen_at', '<=', now())->count();
        $this->assertGreaterThan(0, $inTreatment);
        $snapshot = CensusSnapshot::where('unit_id', $edUnit->unit_id)->latest('captured_at')->firstOrFail();
        $this->assertSame($inTreatment, $snapshot->occupied);
        $this->assertSame(50 - $inTreatment, $snapshot->available);
        $this->assertSame($inTreatment, app(ResourceManagementService::class)->build()['summary']['occupancy']['occupied']);

        $this->seed(DemoTuningSeeder::class);
        $this->assertSame($inTreatment, app(ResourceManagementService::class)->build()['summary']['occupancy']['occupied']);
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
