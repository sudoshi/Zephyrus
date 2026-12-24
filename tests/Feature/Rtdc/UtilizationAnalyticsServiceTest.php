<?php

declare(strict_types=1);

namespace Tests\Feature\Rtdc;

use App\Models\CensusSnapshot;
use App\Models\Unit;
use App\Services\Rtdc\UtilizationAnalyticsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class UtilizationAnalyticsServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_no_census_sends_no_tiles_instead_of_a_green_zero(): void
    {
        $payload = app(UtilizationAnalyticsService::class)->build();

        $this->assertSame([], $payload['kpis']);
        $this->assertSame([], $payload['unitCensus']);
    }

    public function test_the_trend_covers_the_newest_thirty_days(): void
    {
        $unit = $this->unit();
        for ($daysAgo = 39; $daysAgo >= 0; $daysAgo--) {
            $this->snapshot($unit, $daysAgo, staffed: 100, occupied: 40 + (39 - $daysAgo));
        }

        $trend = app(UtilizationAnalyticsService::class)->build()['occupancyTrend'];

        $this->assertCount(30, $trend);
        $this->assertSame(50, $trend[0]['occupancy']);
        $this->assertSame(79, $trend[29]['occupancy']);
        $this->assertSame(now()->format('M j'), $trend[29]['label']);
    }

    public function test_a_day_without_staffed_beds_is_left_out_of_the_trend(): void
    {
        $unit = $this->unit();
        $this->snapshot($unit, 1, staffed: 0, occupied: 0);
        $this->snapshot($unit, 0, staffed: 10, occupied: 9);

        $this->assertSame([90], array_column(app(UtilizationAnalyticsService::class)->build()['occupancyTrend'], 'occupancy'));
    }

    public function test_a_census_without_staffed_beds_has_unknown_occupancy(): void
    {
        $this->snapshot($this->unit(), 0, staffed: 0, occupied: 0);

        $payload = app(UtilizationAnalyticsService::class)->build();
        $tiles = collect($payload['kpis'])->keyBy('key');

        foreach (['house-occupancy', 'acuity-occupancy'] as $key) {
            $this->assertSame('neutral', $tiles[$key]['status'], $key);
            $this->assertSame('—', $tiles[$key]['display'], $key);
        }
        $this->assertSame('neutral', $payload['unitCensus'][0]['status']);
    }

    private function unit(): Unit
    {
        return Unit::create(['name' => '5 East', 'type' => 'med_surg', 'staffed_bed_count' => 100, 'ratio_floor' => 5]);
    }

    private function snapshot(Unit $unit, int $daysAgo, int $staffed, int $occupied): void
    {
        CensusSnapshot::create([
            'unit_id' => $unit->unit_id, 'captured_at' => now()->subDays($daysAgo), 'staffed_beds' => $staffed,
            'occupied' => $occupied, 'available' => max(0, $staffed - $occupied), 'blocked' => 0, 'acuity_adjusted_capacity' => $staffed,
        ]);
    }
}
