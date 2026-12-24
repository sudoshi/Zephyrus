<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use App\Services\Analytics\TurnoverTimesService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

final class TurnoverTimesServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_time_of_day_and_day_of_week_carry_the_number_of_turnovers(): void
    {
        $monday = Carbon::parse('2026-11-02 09:00');
        foreach ([20, 40] as $minutes) {
            $this->orCase($monday, ['turnover_time' => $minutes], ['procedure_start_time' => $monday]);
        }

        $site = app(TurnoverTimesService::class)->build()['sites']['Main OR'];

        $this->assertSame(
            [['range' => '8:00-10:00', 'medianTurnoverTime' => 30, 'averageTurnoverTime' => 30.0, 'turnovers' => 2]],
            $site['timeOfDay'],
        );
        $this->assertSame(2, $site['dayOfWeek'][0]['turnovers']);
    }

    public function test_a_site_and_service_without_turnovers_have_no_duration(): void
    {
        $this->orCase(Carbon::parse('2026-11-02 09:00'));

        $payload = app(TurnoverTimesService::class)->build();

        foreach ([$payload['sites']['Main OR'], $payload['services']['General Surgery']] as $row) {
            $this->assertNull($row['medianTurnoverTime']);
            $this->assertNull($row['averageTurnoverTime']);
            $this->assertSame(1, $row['totalCases']);
            $this->assertSame(0, $row['totalTurnovers']);
        }
    }
}
