<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use App\Services\Analytics\BlockUtilizationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class BlockUtilizationServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_one_recorded_day_has_no_trend(): void
    {
        $this->block(Carbon::parse('2026-06-01'), []);

        $payload = (new BlockUtilizationService)->build();

        $this->assertNull($payload['locationData'][0]['utilizationTrend']);
        $this->assertNull($payload['serviceNonPrime']['General Surgery']['trend']);
        $this->assertNull($payload['serviceNonPrime']['General Surgery']['status']);
    }

    public function test_a_trend_compares_the_later_half_with_the_earlier_half(): void
    {
        $this->block(Carbon::parse('2026-06-01'), ['utilization_percentage' => 60, 'non_prime_time_percentage' => 10]);
        $this->block(Carbon::parse('2026-06-02'), ['utilization_percentage' => 80, 'non_prime_time_percentage' => 10]);

        $payload = (new BlockUtilizationService)->build();

        $this->assertSame('+20.0 pts', $payload['locationData'][0]['utilizationTrend']);
        $this->assertSame('Unchanged', $payload['serviceNonPrime']['General Surgery']['status']);
        // The house-wide change must not be passed off as each site's own.
        $this->assertArrayNotHasKey('utilizationTrend', $payload['sites']['Main OR']['metrics']);
    }

    public function test_low_utilization_is_not_reported_as_a_release(): void
    {
        $this->block(Carbon::parse('2026-06-01'), ['utilization_percentage' => 60]);

        $block = (new BlockUtilizationService)->build()['blockData'][0];

        $this->assertArrayNotHasKey('released', $block);
        $this->assertTrue($block['below70']);
    }

    public function test_a_service_lists_only_the_locations_where_it_has_blocks(): void
    {
        $this->block(Carbon::parse('2026-06-01'), []);
        DB::table('prod.locations')->insert(['location_id' => 2, 'name' => 'Annex', 'abbreviation' => 'ANX', 'type' => 'OR', 'pos_type' => 'inpatient']);

        $this->assertSame(['Main OR'], (new BlockUtilizationService)->build()['serviceData'][0]['sites']);
    }

    public function test_weekend_and_after_hours_counts_are_unknown_without_cases(): void
    {
        $this->block(Carbon::parse('2026-06-01'), []);
        $this->assertNull((new BlockUtilizationService)->build()['nonPrimeData']['weekendCases']);
        $this->assertNull((new BlockUtilizationService)->build()['nonPrimeData']['afterHoursCases']);

        $this->orCase(Carbon::parse('2026-06-01 09:00'));
        $this->assertSame(0, (new BlockUtilizationService)->build()['nonPrimeData']['weekendCases']);
    }
}
