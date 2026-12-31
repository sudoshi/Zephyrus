<?php

declare(strict_types=1);

namespace Tests\Feature\Predictions;

use App\Services\Predictions\ResourcePlanningService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Feature\Analytics\SeedsOrCases;
use Tests\TestCase;

final class ResourcePlanningServiceTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOrCases;

    public function test_required_staff_is_an_estimate_and_no_staffed_figure_is_sent(): void
    {
        $this->performedCase(Carbon::parse('2026-05-04 09:00'));
        $this->performedCase(Carbon::parse('2026-06-01 09:00'));

        $plan = (new ResourcePlanningService)->build();

        $this->assertTrue($plan['hasData']);
        $this->assertSame(3.6, $plan['staffPerRoom']);
        $this->assertSame(['rooms' => 1, 'surgeons' => 1], $plan['available']);
        $this->assertArrayNotHasKey('staffingGap', $plan['metrics']);
        $this->assertSame('Jun 2026 (part month)', $plan['comparedWith']);
        $this->assertSame((int) ceil($plan['metrics']['requiredRooms']['value'] * 3.6), $plan['metrics']['requiredStaff']['value']);
    }

    public function test_months_keep_their_names_on_the_last_day_of_a_longer_month(): void
    {
        // A month parsed without a day borrows today's: on the 31st, June
        // would roll over and be labelled July.
        $this->travelTo('2026-12-31T00:06:00Z');
        $this->performedCase(Carbon::parse('2026-05-04 09:00'));
        $this->performedCase(Carbon::parse('2026-06-01 09:00'));

        $plan = (new ResourcePlanningService)->build();

        $this->assertSame('Jun 2026 (part month)', $plan['comparedWith']);
        $this->assertSame('Jul 2026', $plan['byMonth'][0]['month']);
    }

    public function test_no_history_is_unknown_not_zero(): void
    {
        $plan = (new ResourcePlanningService)->build();

        $this->assertFalse($plan['hasData']);
        foreach (['requiredStaff', 'requiredRooms', 'projectedUtilization', 'requiredOrHours'] as $key) {
            $this->assertNull($plan['metrics'][$key]['value'], $key);
        }
        $this->assertSame(['rooms' => null, 'surgeons' => null], $plan['available']);
    }

    public function test_cases_without_a_usable_duration_do_not_get_a_made_up_one(): void
    {
        $start = Carbon::parse('2026-06-01 09:00');
        $this->orCase($start, null, ['procedure_start_time' => $start, 'procedure_end_time' => $start]);

        $this->assertFalse((new ResourcePlanningService)->build()['hasData']);
    }

    private function performedCase(Carbon $start): void
    {
        $this->orCase($start, null, ['procedure_start_time' => $start, 'procedure_end_time' => $start->copy()->addHours(2)]);
    }
}
