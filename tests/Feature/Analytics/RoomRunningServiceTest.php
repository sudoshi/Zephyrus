<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use App\Services\Analytics\RoomRunningService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

final class RoomRunningServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_no_or_logs_means_no_sites_instead_of_a_zero_site(): void
    {
        $this->orReferences();

        $payload = (new RoomRunningService)->build();

        $this->assertSame([], $payload['sites']);
        $this->assertSame([], $payload['yearOverYear']['currentYear']);
        $this->assertSame([], $payload['yearOverYear']['previousYear']);
    }

    public function test_the_previous_year_is_only_what_was_recorded_a_year_earlier(): void
    {
        $this->loggedCase(Carbon::parse('2026-05-04 09:00'));
        $this->loggedCase(Carbon::parse('2026-06-01 09:00'));

        $this->assertSame([], (new RoomRunningService)->build()['yearOverYear']['previousYear']);

        $this->loggedCase(Carbon::parse('2025-06-02 09:00'));

        $yoy = (new RoomRunningService)->build()['yearOverYear'];
        $this->assertSame(['May', 'Jun'], array_column($yoy['currentYear'], 'month'));
        $this->assertSame([['month' => 'May', 'value' => null], ['month' => 'Jun', 'value' => 1.0]], $yoy['previousYear']);
    }

    public function test_the_hourly_chart_holds_only_counted_rooms(): void
    {
        $this->loggedCase(Carbon::parse('2026-06-01 09:00'));

        $chart = (new RoomRunningService)->build()['memhOR'];

        $this->assertSame(['maxOccupied', 'avgOccupied'], array_keys($chart['dataSeries']));
        $this->assertSame('Max rooms occupied', $chart['dataSeries']['maxOccupied']['id']);
        $this->assertCount(24, $chart['dataSeries']['maxOccupied']['data']);
        $this->assertEquals(1, $chart['dataSeries']['maxOccupied']['data'][9]['value']);
        $this->assertArrayNotHasKey('timeOfDay', $chart['statistics']);
        $this->assertArrayNotHasKey('verticalMarkers', $chart);
        $this->assertArrayNotHasKey('filters', $chart);
    }

    public function test_a_service_without_recorded_utilization_is_unknown_not_zero(): void
    {
        $this->loggedCase(Carbon::parse('2026-06-01 09:00'));

        $this->assertNull((new RoomRunningService)->build()['services']['General Surgery']['utilizationRate']);
    }

    private function loggedCase(Carbon $start): void
    {
        $this->orCase($start, null, ['or_in_time' => $start, 'or_out_time' => $start->copy()->addHours(2)]);
    }
}
