<?php

declare(strict_types=1);

namespace Tests\Feature\Rtdc;

use App\Models\Encounter;
use App\Models\Unit;
use App\Services\Rtdc\ServiceHuddleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class ServiceHuddleEvidenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_roster_never_invents_identity_or_vital_signs(): void
    {
        config(['demo.enabled' => true]);
        $encounter = $this->encounter(2);

        $row = app(ServiceHuddleService::class)->build()['patients'][0];

        $this->assertSame("Encounter {$encounter->encounter_id}", $row['label']);
        foreach (['name', 'mrn', 'age', 'vitalSigns', 'careJourney'] as $field) {
            $this->assertArrayNotHasKey($field, $row);
        }
    }

    public function test_care_team_and_service_line_are_named_as_simulated_or_left_empty(): void
    {
        $this->encounter(2);

        config(['demo.enabled' => true]);
        $demo = app(ServiceHuddleService::class)->build();
        config(['demo.enabled' => false]);
        $recorded = app(ServiceHuddleService::class)->build();

        $this->assertSame(['service line', 'care team'], $demo['simulatedFields']);
        $this->assertNotNull($demo['patients'][0]['service']);
        $this->assertSame([], $recorded['simulatedFields']);
        foreach (['service', 'primaryTeam', 'assignedNurse', 'consultingServices'] as $field) {
            $this->assertNull($recorded['patients'][0][$field], $field);
        }
    }

    /** AcuityService weights tier 4 as the heaviest workload. */
    #[DataProvider('tiers')]
    public function test_the_heaviest_tier_is_the_most_severe(int $tier, string $status): void
    {
        $this->encounter($tier);

        $payload = app(ServiceHuddleService::class)->build();

        $this->assertSame($status, $payload['patients'][0]['status']);
        $this->assertSame(1, $payload['metrics']['acuityStatus'][strtolower($status)]);
    }

    /** @return array<string, array{int, string}> */
    public static function tiers(): array
    {
        return ['tier 1' => [1, 'Stable'], 'tier 2' => [2, 'Stable'], 'tier 3' => [3, 'Guarded'], 'tier 4' => [4, 'Critical']];
    }

    public function test_an_estimated_discharge_date_says_where_it_comes_from(): void
    {
        $this->encounter(2);
        $this->encounter(2, ['expected_discharge_date' => now()->addDays(2)->toDateString()]);

        $basis = array_column(array_column(app(ServiceHuddleService::class)->build()['patients'], 'dischargePlan'), 'basis');

        $this->assertEqualsCanonicalizing(['typical stay', 'recorded'], $basis);
    }

    /** @param  array<string, mixed>  $attributes */
    private function encounter(int $tier, array $attributes = []): Encounter
    {
        $unit = Unit::firstOrCreate(['name' => '5 East'], ['type' => 'med_surg', 'staffed_bed_count' => 30, 'ratio_floor' => 5]);

        return Encounter::create($attributes + [
            'unit_id' => $unit->unit_id, 'patient_ref' => 'sim-'.uniqid(), 'acuity_tier' => $tier,
            'status' => 'active', 'admitted_at' => now()->subDay(),
        ]);
    }
}
