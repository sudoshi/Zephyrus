<?php

namespace Tests\Feature\PatientFlow;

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

        // Insert in collision order. Each space has a chain of three overlapping
        // keys and shares its checkpoint times with the other space.
        $first = CarbonImmutable::parse('2026-12-31T07:00:31Z');
        $expected = [];
        foreach (['A', 'B'] as $name) {
            $space = DB::table('hosp_space.facility_spaces')->insertGetId([
                'space_code' => 'REBASE-'.$name, 'space_name' => 'Synthetic '.$name,
                'space_category' => 'support', 'status' => 'planned',
            ], 'facility_space_id');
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
        $this->assertDatabaseCount('flow_core.occupancy_snapshots', count($expected));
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
}
