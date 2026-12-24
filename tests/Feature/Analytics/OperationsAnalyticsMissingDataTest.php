<?php

namespace Tests\Feature\Analytics;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class OperationsAnalyticsMissingDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_checks_with_nothing_to_measure_do_not_pass(): void
    {
        $checks = collect($this->section('data-quality')['checks'])->keyBy('label');

        foreach (['ED timestamp completeness', 'Transport target completeness', 'PDSA ownership'] as $label) {
            $this->assertSame('warning', $checks[$label]['status'], $label);
            $this->assertStringNotContainsString('100%', $checks[$label]['detail'], $label);
        }
    }

    public function test_measured_completeness_is_still_scored(): void
    {
        foreach ([now()->subHour(), null] as $index => $seenAt) {
            DB::table('prod.ed_visits')->insert([
                'patient_ref' => "ed-{$index}", 'arrived_at' => now()->subHours(2), 'provider_seen_at' => $seenAt,
                'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        $check = collect($this->section('data-quality')['checks'])->firstWhere('label', 'ED timestamp completeness');

        $this->assertSame('critical', $check['status']);
        $this->assertSame('50% provider-seen coverage', $check['detail']);
    }

    public function test_metrics_without_records_are_null_and_never_green(): void
    {
        $unmeasured = [
            'overview' => ['System Strain', 'Net Bed Forecast'],
            'live' => ['House Occupancy', 'Net Bed Position'],
            'retrospective' => ['LWBS Rate', 'Door to Provider', 'Block Utilization'],
            'predictive' => ['Expected Demand', 'Weighted Discharges', 'Bed Need', 'Surge Probability'],
            'process-intelligence' => ['Placement Cycle'],
        ];

        foreach ($unmeasured as $section => $labels) {
            $metrics = collect($this->section($section)['metrics'])->keyBy('label');
            foreach ($labels as $label) {
                $this->assertNull($metrics[$label]['value'], $label);
                $this->assertSame('neutral', $metrics[$label]['status'], $label);
            }
            $this->assertNotContains('success', $metrics->pluck('status')->all(), $section);
        }
    }

    public function test_an_empty_action_queue_is_empty_and_is_not_an_opportunity(): void
    {
        $this->assertSame([], $this->section('overview')['actionQueue']);
        $this->assertNotContains(
            'No high-risk operating signals detected',
            array_column($this->section('opportunities')['opportunities'], 'title'),
        );
    }

    private function section(string $section): array
    {
        return $this->actingAs(User::factory()->create())
            ->getJson("/api/analytics/{$section}")->assertOk()->json('data');
    }
}
