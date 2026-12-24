<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use App\Services\Analytics\PrimetimeUtilizationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

final class PrimetimeUtilizationServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_utilization_is_the_recorded_block_figure_at_every_level(): void
    {
        $monday = Carbon::parse('2026-11-02 09:00');
        $this->orCase($monday, ['utilization_percentage' => 20, 'prime_time_minutes' => 90, 'non_prime_time_minutes' => 10]);
        $this->block($monday, ['utilization_percentage' => 72]);

        $payload = app(PrimetimeUtilizationService::class)->build();

        $this->assertSame(72.0, $payload['overallMetrics']['primeTimeUtilization']);
        $this->assertSame([['month' => 'Nov 26', 'utilization' => 72.0, 'nonPrime' => 10.0]], $payload['utilizationData']);
        $this->assertSame(72.0, $payload['sites']['MOR']['primeTimeUtilization']);
        $this->assertSame([['month' => 'Nov 26', 'value' => 72.0]], $payload['sites']['MOR']['trends']['primeTimeUtilization']);
        $this->assertSame(72.0, $payload['services']['General Surgery']['primeTimeUtilization']);
        $this->assertSame(72.0, $payload['providers']['Dr Test']['primeTimeUtilization']);
        $this->assertSame(['utilization' => 72.0, 'nonPrime' => 10.0, 'cases' => 1], $payload['weekdayData']['MOR']['Monday']);
        $this->assertSame(['utilization' => null, 'nonPrime' => null, 'cases' => 0], $payload['weekdayData']['MOR']['Tuesday']);
    }

    public function test_utilization_is_unknown_without_block_records(): void
    {
        $this->orCase(Carbon::parse('2026-11-02 09:00'), ['utilization_percentage' => 20]);

        $payload = app(PrimetimeUtilizationService::class)->build();

        foreach ([$payload['overallMetrics'], $payload['sites']['MOR'], $payload['services']['General Surgery'], $payload['providers']['Dr Test']] as $row) {
            $this->assertNull($row['primeTimeUtilization']);
            $this->assertNull($row['nonPrimeTimePercentage']);
            $this->assertNull($row['casesInNonPrimeTime']);
            $this->assertSame(1, $row['totalCases']);
        }
        foreach (['potentialCases', 'additionalCasePotential', 'ORsPerWeekAvailable', 'ORDifference'] as $key) {
            $this->assertNull($payload['serviceAnalysis']['General Surgery'][$key], $key);
            $this->assertNull($payload['serviceAnalysis']['Grand Total'][$key], $key);
        }
    }

    public function test_the_previous_period_is_recorded_or_unknown(): void
    {
        $recent = Carbon::parse('2026-11-30 09:00');
        $this->orCase($recent, ['prime_time_minutes' => 80, 'non_prime_time_minutes' => 20]);
        $this->block($recent, ['utilization_percentage' => 70]);

        $row = app(PrimetimeUtilizationService::class)->build()['serviceAnalysis'];
        foreach (['General Surgery', 'Grand Total'] as $name) {
            $this->assertNull($row[$name]['primeTimePrevious'], $name);
            $this->assertNull($row[$name]['workDuringPrimeTimePrevious'], $name);
        }

        $earlier = Carbon::parse('2026-11-02 09:00');
        $this->orCase($earlier, ['prime_time_minutes' => 60, 'non_prime_time_minutes' => 40]);
        $this->block($earlier, ['utilization_percentage' => 50]);

        $row = app(PrimetimeUtilizationService::class)->build()['serviceAnalysis'];
        foreach (['General Surgery', 'Grand Total'] as $name) {
            $this->assertSame(70.0, $row[$name]['primeTimeCurrent'], $name);
            $this->assertSame(50.0, $row[$name]['primeTimePrevious'], $name);
            $this->assertSame(20.0, $row[$name]['workDuringPrimeTimeCurrent'], $name);
            $this->assertSame(40.0, $row[$name]['workDuringPrimeTimePrevious'], $name);
        }
    }
}
