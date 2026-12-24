<?php

namespace Tests\Feature\Rtdc;

use App\Models\Encounter;
use App\Models\Unit;
use App\Models\User;
use App\Services\Rtdc\DischargePrioritiesService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** A discharge list that misnames its patients is worse than one without names. */
final class DischargePrioritiesIdentityTest extends TestCase
{
    use RefreshDatabase;

    public function test_rows_are_identified_by_encounter_without_an_invented_name_or_age(): void
    {
        $encounter = $this->encounters(1)[0];

        $row = $this->rows(app(DischargePrioritiesService::class)->build())[0];

        $this->assertSame((int) $encounter->encounter_id, $row['id']);
        $this->assertSame("Encounter {$encounter->encounter_id}", $row['label']);
        $this->assertArrayNotHasKey('name', $row);
        $this->assertArrayNotHasKey('age', $row);
    }

    public function test_a_unit_without_a_census_snapshot_has_unknown_capacity_not_zero(): void
    {
        $this->encounters(1);

        $this->assertNull($this->rows(app(DischargePrioritiesService::class)->build())[0]['unitCapacity']);
    }

    public function test_totals_count_every_patient_when_a_column_is_capped(): void
    {
        $this->encounters(20);

        $payload = app(DischargePrioritiesService::class)->build();

        $this->assertSame(20, array_sum($payload['totals']));
        $this->assertLessThan(20, count($this->rows($payload)));
    }

    public function test_a_link_to_one_encounter_shows_it_even_when_its_column_is_capped(): void
    {
        $all = array_map(fn (Encounter $encounter): int => (int) $encounter->encounter_id, $this->encounters(20));
        $service = app(DischargePrioritiesService::class);
        $hidden = array_values(array_diff($all, array_column($this->rows($service->build()), 'id')))[0];

        $payload = $service->build($hidden);

        $this->assertSame([$hidden], array_column($this->rows($payload), 'id'));
        $this->assertSame($hidden, $payload['encounterId']);
        $this->assertSame(1, array_sum($payload['totals']));
    }

    public function test_a_link_to_an_encounter_that_left_the_list_is_empty_not_another_patient(): void
    {
        $this->encounters(2);

        $this->actingAs(User::factory()->create())
            ->get('/rtdc/predictions/discharge?encounterId=999999')
            ->assertInertia(fn (Assert $page) => $page
                ->where('encounterId', 999999)
                ->where('totals', [1 => 0, 2 => 0, 3 => 0, 4 => 0]));
    }

    /** @return list<Encounter> */
    private function encounters(int $count): array
    {
        $unit = Unit::create(['name' => '5 East', 'type' => 'med_surg', 'staffed_bed_count' => 30, 'ratio_floor' => 5]);

        return array_map(fn (int $i): Encounter => Encounter::create([
            'unit_id' => $unit->unit_id, 'patient_ref' => "sim-{$i}", 'acuity_tier' => 2, 'status' => 'active', 'admitted_at' => now()->subDay(),
        ]), range(1, $count));
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    private function rows(array $payload): array
    {
        return array_merge($payload['priority1'], $payload['priority2'], $payload['priority3'], $payload['priority4']);
    }
}
