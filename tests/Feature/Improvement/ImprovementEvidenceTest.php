<?php

namespace Tests\Feature\Improvement;

use App\Models\PdsaCycle;
use App\Models\Unit;
use App\Models\User;
use App\Services\DashboardService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

final class ImprovementEvidenceTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->user = User::factory()->create(['must_change_password' => false]);
    }

    public function test_an_empty_source_is_reported_as_not_evaluated_rather_than_clear(): void
    {
        $data = app(DashboardService::class)->getBottleneckStats();

        $this->assertSame([], $data['bottleneckData']);
        $this->assertCount(5, $data['checks']);
        $this->assertSame([0, 0, 0, 0, 0], array_column($data['checks'], 'evaluated'));
    }

    public function test_bottlenecks_describe_what_was_counted_without_a_trend_or_a_cause(): void
    {
        $this->longStays(unitType: 'med_surg', over: 2, under: 1);
        $this->blockedBeds(3);

        $data = app(DashboardService::class)->getBottleneckStats();
        $rows = collect($data['bottleneckData'])->keyBy('countUnit');

        $this->assertSame(2, $rows['patients']['count']);
        $this->assertSame('Stays Past the GMLOS Reference', $rows['patients']['type']);
        $this->assertSame(3, $rows['beds']['count']);
        $this->assertNotNull($rows['beds']['observedAt']);
        foreach ($data['bottleneckData'] as $row) {
            foreach (['trend', 'keyFactors', 'cascadingImpact', 'patientsAffected'] as $invented) {
                $this->assertArrayNotHasKey($invented, $row);
            }
        }
        $this->assertSame(3, collect($data['checks'])->firstWhere('key', 'long_stay')['evaluated']);
    }

    public function test_patient_impact_counts_patients_and_not_beds_or_gaps(): void
    {
        $this->longStays(unitType: 'med_surg', over: 2, under: 0);
        $this->blockedBeds(3);

        $stats = app(DashboardService::class)->getBottleneckStats()['stats'];

        $this->assertSame(['active' => 2, 'patientImpact' => 2], $stats);
    }

    public function test_illustrative_panels_are_sent_only_in_demo_mode(): void
    {
        foreach ([true, false] as $demo) {
            config(['demo.enabled' => $demo]);

            $this->actingAs($this->user)->get('/improvement/bottlenecks')->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('Improvement/Bottlenecks')
                    ->missing('bottlenecks.resourceData')
                    ->has('sampleResources', $demo ? 5 : 0));

            $this->actingAs($this->user)->get('/improvement/root-cause')->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('Improvement/RootCause')
                    ->where('sampleEvidence', $demo)
                    ->has('rootCauses', $demo ? 5 : 0));
        }
    }

    public function test_active_is_the_cycle_list_filtered_by_recorded_status(): void
    {
        $active = $this->cycle(['title' => 'Active one', 'status' => 'active']);
        $this->cycle(['title' => 'Planned one', 'status' => 'planned', 'started_at' => null]);
        $this->cycle(['title' => 'Done', 'status' => 'completed', 'completed_at' => now()]);
        $this->cycle(['title' => 'Removed', 'status' => 'active', 'is_deleted' => true]);

        $index = $this->cyclesFrom('/improvement/pdsa');
        $activeOnly = $this->cyclesFrom('/improvement/active');

        $this->assertSame(['active', 'completed', 'planned'], collect($index)->pluck('status')->sort()->values()->all());
        $this->assertSame([$active->pdsa_cycle_id], array_column($activeOnly, 'id'));
        $this->assertSame(collect($index)->firstWhere('id', $active->pdsa_cycle_id), $activeOnly[0]);

        $this->actingAs($this->user)->get('/improvement/active')
            ->assertInertia(fn (Assert $page) => $page
                ->where('cycleCounts', ['total' => 3, 'planned' => 1, 'active' => 1, 'completed' => 1]));
    }

    public function test_a_cycle_carries_its_saved_fields_and_nulls_for_the_rest(): void
    {
        $full = $this->cycle([
            'owner' => 'C. Rivera, RN', 'objective' => 'Cut delay from 85 to 60 minutes.',
            'rationale' => 'Orders cluster after rounds.', 'prediction' => 'Earlier departures.',
            'target_date' => '2027-02-01',
        ]);
        $bare = $this->cycle(['owner' => 'seeder', 'started_at' => null]);

        $service = app(DashboardService::class);
        $saved = $service->getPdsaCycle((string) $full->pdsa_cycle_id);
        $empty = $service->getPdsaCycle((string) $bare->pdsa_cycle_id);

        $this->assertSame('2027-02-01', $saved['targetDate']);
        $this->assertSame('C. Rivera, RN', $saved['owner']);
        $this->assertSame('Orders cluster after rounds.', $saved['rationale']);
        foreach (['owner', 'unit', 'objective', 'rationale', 'prediction', 'startedAt', 'completedAt', 'targetDate'] as $field) {
            $this->assertNull($empty[$field], $field);
        }
        foreach (['progress', 'currentPhase', 'metrics', 'study', 'dischargeFailures', 'dueDate'] as $invented) {
            $this->assertArrayNotHasKey($invented, $saved);
        }
        $this->assertSame([], $saved['barriers']);
    }

    public function test_a_cycle_lists_only_barriers_linked_to_it(): void
    {
        $cycle = $this->cycle();
        $this->barrier(['description' => 'Linked', 'pdsa_cycle_id' => $cycle->pdsa_cycle_id]);
        $this->barrier(['description' => 'Unlinked']);

        $barriers = app(DashboardService::class)->getPdsaCycle((string) $cycle->pdsa_cycle_id)['barriers'];

        $this->assertSame(['Linked'], array_column($barriers, 'description'));
    }

    public function test_an_unknown_deleted_or_malformed_cycle_id_is_not_found(): void
    {
        $deleted = $this->cycle(['is_deleted' => true]);

        foreach (['999999', (string) $deleted->pdsa_cycle_id, 'abc', '99999999999999999999999'] as $id) {
            $this->actingAs($this->user)->get("/improvement/pdsa/{$id}")->assertNotFound();
        }
    }

    public function test_a_draft_link_prefills_the_form_and_saves_nothing(): void
    {
        $this->prefill(['title' => 'Late transfers', 'rationale' => "Line one\nLine two", 'source' => 'barrier'])
            ->assertInertia(fn (Assert $page) => $page->component('Improvement/PDSA/Create')
                ->where('prefill', [
                    'title' => 'Late transfers', 'objective' => '',
                    'rationale' => "Line one\nLine two", 'source' => 'barrier',
                ]));

        $this->assertSame(0, PdsaCycle::count());
    }

    public function test_prefill_is_truncated_stripped_and_limited_to_known_fields(): void
    {
        $markup = '<script>alert(1)</script>';

        $this->prefill([
            'title' => $markup.str_repeat('é', 400),
            'objective' => ['nested' => 'x'],
            'rationale' => "a\u{202E}b\x07c".str_repeat('z', 5000),
            'owner' => 'Someone else', 'status' => 'completed', 'source' => 'https://evil.test',
        ])->assertInertia(function (Assert $page) use ($markup): void {
            $prefill = $page->toArray()['props']['prefill'];

            // Kept as literal text: escaping belongs to the page that renders it.
            $this->assertStringStartsWith($markup, $prefill['title']);
            $this->assertSame(255, mb_strlen($prefill['title']));
            $this->assertSame('', $prefill['objective']);
            $this->assertStringStartsWith('abczzz', $prefill['rationale']);
            $this->assertSame(2000, mb_strlen($prefill['rationale']));
            $this->assertNull($prefill['source']);
            $this->assertSame(['title', 'objective', 'rationale', 'source'], array_keys($prefill));
        });
    }

    public function test_the_create_page_has_no_prefill_without_a_draft(): void
    {
        $this->prefill([])->assertInertia(fn (Assert $page) => $page->where('prefill', null));
        $this->prefill(['source' => 'barrier'])->assertInertia(fn (Assert $page) => $page->where('prefill', null));
    }

    private function prefill(array $query): TestResponse
    {
        return $this->actingAs($this->user)->get('/improvement/pdsa/create?'.http_build_query($query))->assertOk();
    }

    private function cyclesFrom(string $uri): array
    {
        $cycles = [];
        $this->actingAs($this->user)->get($uri)->assertOk()->assertInertia(function (Assert $page) use (&$cycles): void {
            $cycles = $page->toArray()['props']['cycles'];
        });

        return $cycles;
    }

    private function cycle(array $attributes = []): PdsaCycle
    {
        return PdsaCycle::create($attributes + ['title' => 'Cycle', 'status' => 'active', 'started_at' => now()]);
    }

    private function barrier(array $attributes): void
    {
        DB::table('prod.barriers')->insert($attributes + [
            'category' => 'logistical', 'status' => 'open', 'opened_at' => now(),
            'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function unit(string $type): Unit
    {
        return Unit::create([
            'name' => "Unit {$type}", 'abbreviation' => strtoupper(substr($type, 0, 4)), 'type' => $type,
            'staffed_bed_count' => 20, 'ratio_floor' => 4, 'access_standard_minutes' => 120, 'is_deleted' => false,
        ]);
    }

    private function longStays(string $unitType, int $over, int $under): void
    {
        $unit = $this->unit($unitType);
        DB::table('prod.gmlos_references')->insert([
            'unit_type' => $unitType, 'gmlos_days' => 4, 'created_at' => now(), 'updated_at' => now(),
        ]);
        foreach ([...array_fill(0, $over, 9), ...array_fill(0, $under, 1)] as $index => $days) {
            DB::table('prod.encounters')->insert([
                'patient_ref' => "stay-{$index}", 'unit_id' => $unit->unit_id, 'admitted_at' => now()->subDays($days),
                'acuity_tier' => 2, 'status' => 'active', 'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    private function blockedBeds(int $blocked): void
    {
        DB::table('prod.census_snapshots')->insert([
            'unit_id' => $this->unit('icu')->unit_id, 'captured_at' => now(), 'staffed_beds' => 20,
            'occupied' => 10, 'available' => 10 - $blocked, 'blocked' => $blocked,
            'acuity_adjusted_capacity' => 20, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
