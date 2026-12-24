<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use App\Services\Analytics\OrUtilizationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

final class OrUtilizationServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_a_case_without_recorded_metrics_leaves_every_derived_figure_unknown(): void
    {
        $this->orCase(Carbon::parse('2026-06-01 09:00'));

        $payload = app(OrUtilizationService::class)->build();
        $location = $payload['locations']['MOR OR'];

        foreach (['utilization', 'primeTimeUtilization', 'nonPrimeTimeUtilization', 'averageCaseDuration', 'averageTurnoverTime'] as $key) {
            $this->assertNull($location[$key], $key);
        }
        $this->assertSame(1, $location['totalCases']);
        $this->assertNull($location['rooms'][0]['utilization']);
        $this->assertSame(1, $location['rooms'][0]['cases']);
        $this->assertNull($payload['locationMetrics']['MOR OR']['efficiency']['efficiencyRatio']);
        $this->assertNull($payload['locationMetrics']['MOR OR']['opportunity']['utilizationGap']);
        $this->assertNull($payload['locationMetrics']['MOR OR']['opportunity']['potentialAdditionalCases']);
        $this->assertSame([], $payload['trends']['MOR OR']['utilization']);
    }

    public function test_recorded_zero_stays_zero(): void
    {
        $this->orCase(Carbon::parse('2026-06-01 09:00'), ['prime_time_minutes' => 0, 'turnover_time' => 0]);

        $location = app(OrUtilizationService::class)->build()['locations']['MOR OR'];

        $this->assertSame(0.0, $location['utilization']);
        $this->assertSame(0.0, $location['rooms'][0]['utilization']);
        $this->assertSame(0, $location['averageTurnoverTime']);
    }

    public function test_figures_come_from_the_recorded_minutes_and_months(): void
    {
        foreach (['2026-05-04 09:00', '2026-06-01 09:00'] as $day) {
            $start = Carbon::parse($day);
            $this->orCase(
                $start,
                ['prime_time_minutes' => 360, 'non_prime_time_minutes' => 60, 'turnover_time' => 30],
                ['procedure_start_time' => $start, 'procedure_end_time' => $start->copy()->addMinutes(90)],
            );
        }

        $payload = app(OrUtilizationService::class)->build();

        $this->assertSame(50.0, $payload['locations']['MOR OR']['utilization']);
        $this->assertSame(
            ['primeTimeShare' => 80.0, 'totalCases' => 2, 'averageCaseDuration' => 90, 'averageTurnoverTime' => 30],
            $payload['specialties']['General Surgery'],
        );
        // Two cases over two recorded months: one a month, and a 30-point gap on 50% adds 0.6 of that.
        $this->assertSame(1, $payload['locationMetrics']['MOR OR']['opportunity']['potentialAdditionalCases']);
        $this->assertArrayNotHasKey('potentialRevenue', $payload['locationMetrics']['MOR OR']['opportunity']);
    }
}
