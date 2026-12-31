<?php

declare(strict_types=1);

namespace Tests\Feature\Ed;

use App\Services\Ed\ResourceManagementService;
use App\Services\Ed\ResourceOptimizationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

/** ED staffing comes from prod.staffing_plans or is reported as unknown. */
final class EdResourceEvidenceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['demo.enabled' => false, 'app.timezone' => 'UTC']);
        $this->travelTo('2026-12-23 12:00:00');
        DB::table('prod.units')->insertOrIgnore([
            'unit_id' => 1, 'name' => 'Emergency Department', 'type' => 'ed', 'staffed_bed_count' => 40, 'ratio_floor' => 3,
        ]);
        DB::table('prod.census_snapshots')->insert([
            'unit_id' => 1, 'staffed_beds' => 40, 'occupied' => 30, 'available' => 8, 'blocked' => 2, 'captured_at' => now()->subMinutes(20),
        ]);
    }

    public function test_without_a_plan_staffing_is_unknown_not_covered(): void
    {
        $payload = app(ResourceManagementService::class)->build();

        $this->assertNull($payload['summary']['nurseCoverage']);
        $this->assertNull($payload['summary']['equipmentUtilization']);
        $this->assertSame(['ED beds'], array_column($payload['resources'], 'name'));
        $this->assertSame([], $payload['simulatedFields']);
    }

    public function test_staffing_reads_the_recorded_plan_for_the_current_shift(): void
    {
        $this->plan('rn', 'day', required: 12, scheduled: 11, actual: 9);
        $this->plan('rn', 'evening', required: 14, scheduled: 14, actual: 14);

        $coverage = app(ResourceManagementService::class)->build()['summary']['nurseCoverage'];

        $this->assertSame(['value' => 75, 'present' => 9, 'required' => 12, 'status' => 'critical'], $coverage);
    }

    public function test_a_fully_present_role_is_covered_not_critical(): void
    {
        $this->plan('rn', 'day', required: 9, scheduled: 9, actual: 9);
        $this->plan('provider', 'day', required: 3, scheduled: 3, actual: 2);

        $page = app(ResourceManagementService::class)->build();
        $rows = collect($page['resources'])->where('category', 'Staffing')->keyBy('id');

        // The row and the summary tile use one rule.
        $this->assertSame('success', $rows['staff-rn']['status']);
        $this->assertSame('success', $page['summary']['nurseCoverage']['status']);
        // 2 of 3 present is 67% coverage.
        $this->assertSame('critical', $rows['staff-provider']['status']);
    }

    public function test_open_beds_never_overlap_occupied_beds_when_the_snapshot_counts_nobody(): void
    {
        // A later snapshot that records no patients but every bed open, beside
        // a bed table that shows 6 occupied and 2 being cleaned.
        DB::table('prod.census_snapshots')->insert([
            'unit_id' => 1, 'staffed_beds' => 40, 'occupied' => 0, 'available' => 40, 'blocked' => 0, 'captured_at' => now()->subMinutes(5),
        ]);
        foreach (range(1, 40) as $n) {
            DB::table('prod.beds')->insert([
                'unit_id' => 1, 'label' => "ED-{$n}", 'status' => $n <= 6 ? 'occupied' : ($n <= 8 ? 'dirty' : 'available'),
            ]);
        }

        $summary = app(ResourceManagementService::class)->build()['summary'];

        $this->assertSame(6, $summary['occupancy']['occupied']);
        $this->assertSame(32, $summary['availableBeds']['value']);
        $this->assertSame(2, $summary['availableBeds']['cleaning']);
        $this->assertLessThanOrEqual(40, $summary['occupancy']['occupied'] + $summary['availableBeds']['value'] + $summary['availableBeds']['cleaning']);
    }

    public function test_the_headline_counts_patients_present_when_no_bed_occupancy_is_recorded(): void
    {
        // The snapshot counts nobody and there is no bed table, but six
        // patients are in the department. The headline and the rows agree.
        DB::table('prod.census_snapshots')->insert([
            'unit_id' => 1, 'staffed_beds' => 40, 'occupied' => 0, 'available' => 0, 'blocked' => 0, 'captured_at' => now()->subMinutes(5),
        ]);
        foreach (range(1, 6) as $n) {
            DB::table('prod.ed_visits')->insert(['patient_ref' => "present-{$n}", 'arrived_at' => now()->subHour()]);
        }

        $payload = app(ResourceManagementService::class)->build();
        $rooms = array_values(array_filter($payload['resources'], fn (array $row): bool => $row['category'] === 'Rooms'));

        $this->assertSame(6, $payload['summary']['occupancy']['occupied']);
        $this->assertSame(34, $payload['summary']['availableBeds']['value']);
        $this->assertSame(6, array_sum(array_column($rooms, 'inUse')));
    }

    public function test_the_page_time_is_when_the_census_was_observed(): void
    {
        $this->assertSame('2026-12-23T11:40:00+00:00', app(ResourceManagementService::class)->build()['observedAt']);
    }

    public function test_demo_mode_names_the_simulated_care_areas_and_equipment(): void
    {
        config(['demo.enabled' => true]);

        $payload = app(ResourceManagementService::class)->build();

        $this->assertSame(['care areas', 'equipment'], $payload['simulatedFields']);
        $this->assertContains('Ventilators', array_column($payload['resources'], 'name'));
        $this->assertNull($payload['summary']['nurseCoverage'], 'Demo mode must not invent staff.');
    }

    public function test_without_arrivals_there_is_no_forecast(): void
    {
        $payload = app(ResourceOptimizationService::class)->build();

        $this->assertSame([], $payload['forecast']);
        $this->assertSame([], $payload['recommendations']);
        $this->assertSame([], $payload['acuityMix']);
        $this->assertNull($payload['kpis']['peakArrivals']['value']);
        $this->assertFalse($payload['arrivalsRecorded']);
    }

    public function test_an_hour_without_historical_arrivals_predicts_none(): void
    {
        $this->arrivals();

        $byHour = array_column(app(ResourceOptimizationService::class)->build()['forecast'], 'predictedArrivals', 'hour');

        // Arrival timestamps are UTC. The forecast labels use Summit local time.
        $this->assertSame(3, $byHour['09:00']);
        $this->assertSame(0, $byHour['11:00']);
    }

    public function test_the_forecast_does_not_invent_a_roster(): void
    {
        $this->arrivals();
        $payload = app(ResourceOptimizationService::class)->build();

        $this->assertNull($payload['forecast'][0]['availableNurses']);
        $this->assertNull($payload['forecast'][0]['availableProviders']);
        $this->assertNull($payload['kpis']['nurseGap']['value']);
        $this->assertSame('unknown', $payload['forecast'][0]['status']);
        $this->assertStringNotContainsString('covers predicted demand', json_encode($payload['recommendations'], JSON_THROW_ON_ERROR));
    }

    public function test_the_forecast_compares_each_hour_with_the_shift_that_covers_it(): void
    {
        $this->travelTo('2026-12-23T18:00:00Z');
        $this->arrivals();
        foreach (['day' => 9, 'evening' => 5] as $shift => $nurses) {
            $this->plan('rn', $shift, required: $nurses, scheduled: $nurses, actual: 0);
            $this->plan('provider', $shift, required: 3, scheduled: 3, actual: 0);
        }

        $byHour = array_column(app(ResourceOptimizationService::class)->build()['forecast'], 'availableNurses', 'hour');

        $this->assertSame(9, $byHour['14:00']);
        $this->assertSame(5, $byHour['15:00']);
        $this->assertSame(5, $byHour['19:00']);
        $this->travelTo('2026-12-24T02:00:00Z');
        $later = array_column(app(ResourceOptimizationService::class)->build()['forecast'], 'availableNurses', 'hour');
        $this->assertSame(5, $later['22:00']);
        $this->assertNull($later['23:00'], 'No night plan is recorded.');
    }

    /** Three arrivals at 14:xx yesterday, one with an ESI. */
    private function arrivals(): void
    {
        foreach ([2, null, null] as $index => $esi) {
            DB::table('prod.ed_visits')->insert([
                'patient_ref' => "forecast-{$index}", 'esi_level' => $esi, 'arrived_at' => now()->subDay()->setTime(14, 10 * $index),
            ]);
        }
    }

    private function plan(string $role, string $shift, int $required, int $scheduled, int $actual): void
    {
        DB::table('prod.staffing_plans')->insert([
            'plan_uuid' => (string) Str::uuid(), 'unit_id' => 1, 'unit_label' => 'Emergency Department', 'role' => $role,
            'shift_date' => '2026-12-23', 'shift' => $shift, 'required_count' => $required,
            'scheduled_count' => $scheduled, 'actual_count' => $actual, 'minimum_safe_count' => 1, 'status' => 'balanced',
        ]);
    }
}
