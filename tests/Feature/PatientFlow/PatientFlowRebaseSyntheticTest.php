<?php

namespace Tests\Feature\PatientFlow;

use App\Services\Flow\TimelineSnapshotService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PatientFlowRebaseSyntheticTest extends TestCase
{
    use RefreshDatabase;

    public static function overlappingShifts(): array
    {
        return [
            'forward into later checkpoints' => [6 * 3600],
            'backward into earlier checkpoints' => [-6 * 3600],
            'checkpoints off the hourly grid' => [6 * 3600 + 31],
        ];
    }

    #[DataProvider('overlappingShifts')]
    public function test_overlapping_checkpoints_keep_their_identity_and_shift_once(int $seconds): void
    {
        $latest = CarbonImmutable::parse('2026-12-31T06:02:31Z');
        $anchor = $latest->addSeconds($seconds);
        $this->seedReplay($latest);

        // Insert in collision order. Each space has a chain of three overlapping
        // keys and shares its checkpoint times with the other space.
        $first = $latest->subHours(18);
        $expected = [];
        foreach (['A', 'B'] as $name) {
            $space = $this->space($name);
            foreach ([0, 1, 2] as $i) {
                $at = $first->addSeconds($i * $seconds);
                $row = [
                    'snapshot_at' => $at, 'facility_space_id' => $space, 'active_patient_count' => 3 + $i,
                    'generated_from_event_id' => 'sim-move',
                ];
                $id = DB::table('flow_core.occupancy_snapshots')->insertGetId($row, 'occupancy_snapshot_id');
                $expected[] = ['occupancy_snapshot_id' => $id, 'snapshot_at' => $at->addSeconds($seconds)] + $row;
            }
        }

        // Same timestamp in another space, but no event link. Even when a
        // replay row moves from this exact instant the capture must stay put.
        $capture = [
            'snapshot_at' => $first, 'facility_space_id' => $this->space('capture'),
            'active_patient_count' => 8, 'generated_from_event_id' => null,
        ];
        DB::table('flow_core.occupancy_snapshots')->insert($capture);

        $options = ['--anchor' => $anchor->toIso8601String()];
        $this->assertSame(0, Artisan::call('patient-flow:rebase-synthetic', $options + ['--dry-run' => true]));
        $this->assertDatabaseHas('flow_core.flow_events', ['flow_event_id' => 'sim-move', 'occurred_at' => $latest]);
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', [
            'occupancy_snapshot_id' => $expected[0]['occupancy_snapshot_id'], 'snapshot_at' => $first,
        ]);

        $this->assertSame(0, Artisan::call('patient-flow:rebase-synthetic', $options));
        $this->assertStringContainsString('flow_core.occupancy_snapshots: 6 rows', Artisan::output());
        $this->assertSame(0, Artisan::call('patient-flow:rebase-synthetic', $options));
        $this->assertStringContainsString('Already anchored', Artisan::output());
        $this->assertDatabaseCount('flow_core.occupancy_snapshots', count($expected) + 1);
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', $capture);
        foreach ($expected as $row) {
            $this->assertDatabaseHas('flow_core.occupancy_snapshots', $row);
        }
        $this->assertDatabaseHas('flow_core.flow_events', [
            'flow_event_id' => 'sim-move', 'occurred_at' => $anchor, 'recorded_at' => $anchor->addSeconds(5),
        ]);
        $this->assertDatabaseHas('flow_core.encounters', [
            'encounter_ref' => 'sim-stay', 'started_at' => $anchor->subDay(), 'ended_at' => $anchor,
        ]);
    }

    public function test_a_capture_at_a_replay_destination_prevents_any_partial_shift(): void
    {
        $latest = CarbonImmutable::parse('2026-12-31T06:02:00Z');
        $this->seedReplay($latest);
        $space = $this->space('conflict');
        $capture = $latest->startOfHour();
        foreach ([-6 => 'sim-move', 0 => null] as $offset => $event) {
            DB::table('flow_core.occupancy_snapshots')->insert([
                'snapshot_at' => $capture->addHours($offset), 'facility_space_id' => $space,
                'active_patient_count' => 4, 'generated_from_event_id' => $event,
            ]);
        }

        $this->assertSame(1, Artisan::call('patient-flow:rebase-synthetic', ['--anchor' => $latest->addHours(6)->toIso8601String()]));
        $this->assertStringContainsString('recorded occupancy checkpoint', Artisan::output());
        $this->assertDatabaseHas('flow_core.flow_events', ['flow_event_id' => 'sim-move', 'occurred_at' => $latest]);
        $this->assertDatabaseHas('flow_core.encounters', ['encounter_ref' => 'sim-stay', 'ended_at' => $latest]);
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', ['snapshot_at' => $capture, 'generated_from_event_id' => null]);
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', ['snapshot_at' => $capture->subHours(6), 'generated_from_event_id' => 'sim-move']);
    }

    public function test_hourly_capture_takes_ownership_of_an_existing_replay_slot(): void
    {
        $latest = CarbonImmutable::parse('2026-12-31T06:02:00Z');
        $this->seedReplay($latest);
        $space = $this->space('hourly');
        DB::table('prod.units')->insert([
            'name' => 'Hourly capture', 'abbreviation' => 'HRC', 'type' => 'med_surg',
            'facility_space_id' => $space, 'is_deleted' => false,
        ]);
        $id = DB::table('flow_core.occupancy_snapshots')->insertGetId([
            'snapshot_at' => $latest->startOfHour(), 'facility_space_id' => $space,
            'active_patient_count' => 4, 'generated_from_event_id' => 'sim-move',
        ], 'occupancy_snapshot_id');

        app(TimelineSnapshotService::class)->capture($latest);
        $this->assertSame(0, Artisan::call('patient-flow:rebase-synthetic', ['--anchor' => $latest->addHours(6)->toIso8601String()]));
        $this->assertDatabaseHas('flow_core.occupancy_snapshots', [
            'occupancy_snapshot_id' => $id, 'snapshot_at' => $latest->startOfHour(),
            'active_patient_count' => 0, 'generated_from_event_id' => null,
        ]);
    }

    private function space(string $name): int
    {
        return DB::table('hosp_space.facility_spaces')->insertGetId([
            'space_code' => 'REBASE-'.$name, 'space_name' => 'Synthetic '.$name,
            'space_category' => 'support', 'status' => 'planned',
        ], 'facility_space_id');
    }

    private function seedReplay(CarbonImmutable $latest): void
    {
        DB::table('flow_core.patient_identities')->insert([
            'patient_ref' => 'sim-rebase', 'patient_display_ref' => 'sim-rebase', 'identifier_hash' => 'synthetic',
        ]);
        DB::table('flow_core.encounters')->insert([
            'encounter_ref' => 'sim-stay', 'patient_ref' => 'sim-rebase',
            'started_at' => $latest->subDay(), 'ended_at' => $latest,
        ]);
        DB::table('flow_core.flow_events')->insert([
            'flow_event_id' => 'sim-move', 'event_category' => 'movement', 'event_type' => 'transfer',
            'patient_ref' => 'sim-rebase', 'patient_display_ref' => 'sim-rebase', 'encounter_ref' => 'sim-stay',
            'occurred_at' => $latest, 'recorded_at' => $latest->addSeconds(5),
        ]);
    }
}
