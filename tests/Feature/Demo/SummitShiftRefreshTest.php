<?php

namespace Tests\Feature\Demo;

use App\Services\Demo\OperationalDemoDataService;
use App\Services\Staffing\StaffingOperationsService;
use App\Services\Transport\TransportOperationsService;
use Database\Seeders\CaseManagementSeeder;
use Database\Seeders\CommandCenterDemoSeeder;
use Database\Seeders\DemoTuningSeeder;
use Database\Seeders\OperationalDemoDataSeeder;
use Database\Seeders\RtdcSeeder;
use Database\Seeders\StaffingReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

final class SummitShiftRefreshTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_operational_seed_spans_the_refresh_interval_across_midnight(): void
    {
        $this->travelTo('2026-12-30T23:30:00Z');
        $this->seed([RtdcSeeder::class, StaffingReferenceSeeder::class, CaseManagementSeeder::class, CommandCenterDemoSeeder::class, DemoTuningSeeder::class]);
        $this->assertPublishedTrips();
        $this->assertSame(0, (int) DB::table('prod.staffing_plans')
            ->where('notes', OperationalDemoDataService::OWNER)
            ->where('shift_date', '2026-12-31')->sum('actual_count'));
        $this->assertSame(5, DB::table('prod.staffing_requests')
            ->where('requested_by', OperationalDemoDataService::OWNER)->count());

        // Cross both UTC and New York midnight without another publication.
        foreach (['2026-12-30T23:30:00Z', '2026-12-31T00:30:00Z', '2026-12-31T05:29:00Z'] as $stamp) {
            $this->travelTo($stamp);
            $this->assertShiftCoverageAndTransport();
        }

        // A calendar rollover alone cannot manufacture a completion. The next
        // publication must include a real completion event in the new day.
        $this->travelTo('2026-12-31T05:30:00Z');
        $this->seed([OperationalDemoDataSeeder::class, DemoTuningSeeder::class]);
        $this->assertPublishedTrips();
        $this->assertShiftCoverageAndTransport();
    }

    public function test_the_preview_and_refresh_protect_a_next_day_slot_the_scenario_does_not_own(): void
    {
        $this->travelTo('2026-12-30T23:30:00Z');
        $this->seed([RtdcSeeder::class, StaffingReferenceSeeder::class]);
        $unit = DB::table('prod.units')->where('abbreviation', 'ED')->first();
        DB::table('prod.staffing_plans')->insert([
            'plan_uuid' => (string) Str::uuid(),
            'unit_id' => $unit->unit_id,
            'unit_label' => $unit->name,
            'role' => 'rn',
            'shift' => 'day',
            'shift_date' => '2026-12-31',
            'required_count' => 12,
        ]);

        $scenario = app(OperationalDemoDataService::class);
        $this->assertSame([['slot' => 'ED:day:rn']], $scenario->preview()['collisions']);
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Refusing to replace non-scenario staffing slots');
        $scenario->rollForward();
    }

    private function assertPublishedTrips(): void
    {
        $metrics = app(TransportOperationsService::class)->overview()['metrics'];
        $this->assertGreaterThan(0, $metrics['completed_today']);
        $completed = DB::table('prod.transport_requests')
            ->where('requested_by', OperationalDemoDataService::OWNER)->where('status', 'completed');
        $total = $completed->count();
        $onTime = $completed->whereColumn('completed_at', '<=', 'needed_at')->count();
        $this->assertGreaterThan($total / 2, $onTime);
        $this->assertLessThan($total, $onTime);
        $this->assertFalse(DB::table('prod.transport_events')
            ->where('source', OperationalDemoDataService::OWNER)
            ->where('occurred_at', '>', now())->exists());
        $this->assertSame(4, DB::table('prod.transport_requests')
            ->where('requested_by', OperationalDemoDataService::OWNER)
            ->whereNull('completed_at')->where('needed_at', '<', now())->count());
    }

    private function assertShiftCoverageAndTransport(): void
    {
        $office = app(StaffingOperationsService::class)->overview();
        $this->assertGreaterThan(0, $office['coverage']['required_count']);
        $this->assertGreaterThan(0, $office['coverage']['available_count']);
        $this->assertSame(5, $office['metrics']['at_risk_units']);
        $this->assertSame(9, $office['metrics']['total_gap_headcount']);
        $this->assertSame(99, $office['metrics']['coverage_pct']);
        $metrics = app(TransportOperationsService::class)->overview()['metrics'];
        $this->assertSame(20, $metrics['active']);
        $this->assertSame(4, $metrics['at_risk']);
    }
}
