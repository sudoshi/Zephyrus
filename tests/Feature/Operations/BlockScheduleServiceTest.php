<?php

declare(strict_types=1);

namespace Tests\Feature\Operations;

use App\Services\Operations\BlockScheduleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Feature\Analytics\SeedsOrCases;
use Tests\TestCase;

final class BlockScheduleServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_the_band_counts_are_named_for_what_they_count(): void
    {
        $this->block(Carbon::parse('2026-06-01'), ['utilization_percentage' => 60]);
        $this->block(Carbon::parse('2026-06-02'), ['utilization_percentage' => 80]);
        $this->block(Carbon::parse('2026-06-03'), ['utilization_percentage' => 94]);
        $this->block(Carbon::parse('2026-06-04'));

        $metrics = app(BlockScheduleService::class)->build()['metrics'];

        $this->assertSame(4, $metrics['totalBlocks']);
        $this->assertSame(3, $metrics['recordedBlocks']);
        $this->assertSame(78.0, $metrics['utilization']);
        $this->assertSame(1, $metrics['below70']);
        $this->assertSame(1, $metrics['atLeast90']);
        $this->assertArrayNotHasKey('released', $metrics);
        $this->assertArrayNotHasKey('requests', $metrics);
    }

    public function test_the_change_compares_the_two_halves_of_the_range(): void
    {
        $this->block(Carbon::parse('2026-06-01'), ['utilization_percentage' => 60]);
        $this->assertNull(app(BlockScheduleService::class)->build()['metrics']['utilizationChange']);

        $this->block(Carbon::parse('2026-06-02'), ['utilization_percentage' => 75]);
        $this->assertSame(15.0, app(BlockScheduleService::class)->build()['metrics']['utilizationChange']);
    }

    public function test_blocks_without_recorded_utilization_are_unknown_not_zero(): void
    {
        $this->block(Carbon::parse('2026-06-01'));

        $metrics = app(BlockScheduleService::class)->build()['metrics'];

        $this->assertSame(1, $metrics['totalBlocks']);
        $this->assertNull($metrics['utilization']);
        $this->assertNull($metrics['below70']);
        $this->assertNull($metrics['atLeast90']);
    }

    public function test_a_block_after_today_is_upcoming_and_an_earlier_one_is_not(): void
    {
        $this->travelTo('2026-06-02T12:00:00Z');
        $this->block(Carbon::parse('2026-06-01'));
        $this->block(Carbon::parse('2026-06-02'));
        $this->block(Carbon::parse('2026-06-03'));

        $cells = app(BlockScheduleService::class)->build()['calendar']['rows'][0]['cells'];

        $this->assertSame([false, false, true], array_column($cells, 'upcoming'));
    }
}
