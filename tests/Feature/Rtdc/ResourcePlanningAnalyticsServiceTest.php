<?php

declare(strict_types=1);

namespace Tests\Feature\Rtdc;

use App\Models\Unit;
use App\Services\Rtdc\ResourcePlanningAnalyticsService;
use App\Services\RtdcService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class ResourcePlanningAnalyticsServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_no_predictions_means_unknown_coverage_not_full_coverage(): void
    {
        $payload = app(ResourcePlanningAnalyticsService::class)->build();

        foreach (['predictedDemand', 'staffedCapacity', 'coverage', 'netGap', 'unitsAtRisk', 'recommendedRn'] as $key) {
            $this->assertNull($payload['kpis'][$key], $key);
        }
        $this->assertSame(0, $payload['kpis']['unitsPlanned']);
        $this->assertSame([], $payload['recommendations']);
    }

    public function test_a_unit_without_a_staffing_plan_has_unknown_staffed_capacity(): void
    {
        $this->predictDemand($this->unit('5 East'), 6);

        $payload = app(ResourcePlanningAnalyticsService::class)->build();
        $row = $payload['demandVsCapacity'][0];

        $this->assertSame(6, $row['predictedDemand']);
        foreach (['staffedCapacity', 'gap', 'coverage', 'recommendedRn', 'staffStatus'] as $key) {
            $this->assertNull($row[$key], $key);
        }
        $this->assertSame('neutral', $row['status']);
        $this->assertSame(1, $payload['kpis']['unitsWithoutStaffing']);
        $this->assertNull($payload['kpis']['coverage']);
    }

    public function test_house_coverage_compares_only_units_with_a_staffing_plan(): void
    {
        $planned = $this->unit('5 East');
        $this->predictDemand($planned, 5);
        // Six nurses at the planned 4 patients each cover 24 beds, 4 above census.
        $this->plan($planned, required: 5, actual: 6, census: 20);
        $this->predictDemand($this->unit('6 East'), 10);

        $payload = app(ResourcePlanningAnalyticsService::class)->build();

        $this->assertSame(15, $payload['kpis']['predictedDemand']);
        $this->assertSame(4, $payload['kpis']['staffedCapacity']);
        $this->assertSame(80, $payload['kpis']['coverage']);
        $this->assertSame(1, $payload['kpis']['netGap']);
        $this->assertSame(1, $payload['kpis']['recommendedRn']);
        $this->assertSame(['5 East'], array_column($payload['recommendations'], 'unitName'));
    }

    private function unit(string $name): Unit
    {
        return Unit::create(['name' => $name, 'type' => 'med_surg', 'staffed_bed_count' => 20, 'ratio_floor' => 5]);
    }

    private function predictDemand(Unit $unit, int $demand): void
    {
        app(RtdcService::class)->upsertDemand($unit->unit_id, today(), 'by_midnight', ed: $demand, or: 0, transfer: 0, direct: 0);
    }

    private function plan(Unit $unit, int $required, int $actual, int $census): void
    {
        DB::table('prod.staffing_plans')->insert([
            'plan_uuid' => Str::uuid(), 'unit_id' => $unit->unit_id, 'unit_label' => $unit->name, 'role' => 'rn',
            'shift_date' => today(), 'shift' => 'day', 'required_count' => $required, 'actual_count' => $actual,
            'census' => $census, 'ratio_target' => 4,
        ]);
    }
}
