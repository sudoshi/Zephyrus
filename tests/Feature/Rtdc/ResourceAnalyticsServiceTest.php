<?php

declare(strict_types=1);

namespace Tests\Feature\Rtdc;

use App\Models\Bed;
use App\Models\Unit;
use App\Services\Rtdc\ResourceAnalyticsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class ResourceAnalyticsServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_no_staffing_plans_means_unknown_coverage_not_full_coverage(): void
    {
        $this->unit('5 East');

        $payload = app(ResourceAnalyticsService::class)->build();

        foreach (['staffCoverage', 'staffRequired', 'staffPresent', 'staffGap', 'unitsShort', 'ratioBreaches', 'bedsAvailable', 'bedOccupancy'] as $key) {
            $this->assertNull($payload['kpis'][$key], $key);
        }
        $this->assertSame(0, $payload['kpis']['unitsTracked']);
        $this->assertSame(1, $payload['kpis']['unitsTotal']);
    }

    public function test_bed_counts_cover_units_that_have_no_staffing_plan(): void
    {
        $unit = $this->unit('5 East');
        foreach (['occupied', 'available', 'available', 'available'] as $i => $status) {
            Bed::create(['unit_id' => $unit->unit_id, 'label' => "5E-{$i}", 'status' => $status]);
        }

        $kpis = app(ResourceAnalyticsService::class)->build()['kpis'];

        $this->assertSame(3, $kpis['bedsAvailable']);
        $this->assertSame(25, $kpis['bedOccupancy']);
    }

    public function test_a_plan_without_a_requirement_has_unknown_coverage(): void
    {
        $this->plan($this->unit('5 East'), required: 0, actual: 0, census: 0);

        $row = app(ResourceAnalyticsService::class)->build()['staffingByUnit'][0];

        $this->assertNull($row['coverage']);
        $this->assertSame('neutral', $row['status']);
    }

    public function test_patients_with_no_nurse_present_is_a_ratio_breach(): void
    {
        $this->plan($this->unit('5 East'), required: 5, actual: 0, census: 20);

        $payload = app(ResourceAnalyticsService::class)->build();

        $this->assertNull($payload['staffingByUnit'][0]['actualRatio']);
        $this->assertTrue($payload['staffingByUnit'][0]['ratioBreach']);
        $this->assertSame(1, $payload['kpis']['ratioBreaches']);
    }

    public function test_a_request_without_an_owner_is_not_assigned_one(): void
    {
        $unit = $this->unit('5 East');
        DB::table('prod.staffing_requests')->insert([
            'request_uuid' => Str::uuid(), 'unit_id' => $unit->unit_id, 'unit_label' => '5 East',
            'role' => 'rn', 'shift_date' => today(), 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->assertNull(app(ResourceAnalyticsService::class)->build()['openRequests'][0]['owner']);
    }

    private function unit(string $name): Unit
    {
        return Unit::create(['name' => $name, 'type' => 'med_surg', 'staffed_bed_count' => 20, 'ratio_floor' => 5]);
    }

    private function plan(Unit $unit, int $required, int $actual, int $census): void
    {
        DB::table('prod.staffing_plans')->insert([
            'plan_uuid' => Str::uuid(), 'unit_id' => $unit->unit_id, 'unit_label' => $unit->name, 'role' => 'rn',
            'shift_date' => today(), 'shift' => 'day', 'required_count' => $required, 'actual_count' => $actual,
            'census' => $census, 'ratio_target' => 5,
        ]);
    }
}
