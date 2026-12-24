<?php

declare(strict_types=1);

namespace Tests\Feature\Rtdc;

use App\Models\Bed;
use App\Models\CensusSnapshot;
use App\Models\Unit;
use App\Services\Rtdc\BedTrackingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class BedTrackingServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_house_without_beds_reports_unknown_not_zero(): void
    {
        $payload = app(BedTrackingService::class)->build();

        foreach (['total-beds', 'occupied', 'available', 'occupancy', 'turnover', 'blocked'] as $key) {
            $this->assertNull($payload['bedMetrics'][$key], $key);
        }
        $this->assertSame([], $payload['unitCensus']);
    }

    public function test_blocked_beds_are_unknown_until_a_census_is_recorded(): void
    {
        $unit = $this->unitWithBeds();

        $this->assertNull(app(BedTrackingService::class)->build()['bedMetrics']['blocked']);

        $this->snapshot($unit, capacity: 4);

        $this->assertSame(0, app(BedTrackingService::class)->build()['bedMetrics']['blocked']);
    }

    public function test_acuity_adjusted_occupancy_uses_the_recorded_capacity_and_no_invented_offset(): void
    {
        $unit = $this->unitWithBeds();

        // Without a snapshot there is nothing to adjust by.
        $this->assertSame(75, app(BedTrackingService::class)->build()['unitCensus'][0]['acuityAdjustedPct']);

        $this->snapshot($unit, capacity: 5);

        $this->assertSame(60, app(BedTrackingService::class)->build()['unitCensus'][0]['acuityAdjustedPct']);
    }

    /** Three of four beds occupied. */
    private function unitWithBeds(): Unit
    {
        $unit = Unit::create(['name' => '5 East', 'type' => 'med_surg', 'staffed_bed_count' => 4, 'ratio_floor' => 5]);
        foreach (['occupied', 'occupied', 'occupied', 'available'] as $i => $status) {
            Bed::create(['unit_id' => $unit->unit_id, 'label' => "5E-{$i}", 'status' => $status]);
        }

        return $unit;
    }

    private function snapshot(Unit $unit, int $capacity): void
    {
        CensusSnapshot::create([
            'unit_id' => $unit->unit_id, 'captured_at' => now(), 'staffed_beds' => 4,
            'occupied' => 3, 'available' => 1, 'blocked' => 0, 'acuity_adjusted_capacity' => $capacity,
        ]);
    }
}
