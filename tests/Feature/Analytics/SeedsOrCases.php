<?php

declare(strict_types=1);

namespace Tests\Feature\Analytics;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The smallest perioperative dataset that satisfies the prod.* foreign keys. */
trait SeedsOrCases
{
    private function orReferences(): void
    {
        $named = ['name' => 'Test', 'code' => 'T'];
        DB::table('prod.locations')->insertOrIgnore(['location_id' => 1, 'name' => 'Main OR', 'abbreviation' => 'MOR', 'type' => 'OR', 'pos_type' => 'inpatient']);
        DB::table('prod.rooms')->insertOrIgnore(['room_id' => 1, 'location_id' => 1, 'name' => 'OR 1', 'type' => 'OR']);
        DB::table('prod.specialties')->insertOrIgnore(['specialty_id' => 1, 'name' => 'General Surgery', 'code' => 'GS']);
        DB::table('prod.providers')->insertOrIgnore(['provider_id' => 1, 'npi' => '1', 'name' => 'Dr Test', 'specialty_id' => 1, 'type' => 'surgeon']);
        DB::table('prod.services')->insertOrIgnore(['service_id' => 1, 'name' => 'General Surgery', 'code' => 'GEN']);
        DB::table('prod.asa_ratings')->insertOrIgnore(['asa_id' => 1] + $named);
        DB::table('prod.case_classes')->insertOrIgnore(['case_class_id' => 1] + $named);
        DB::table('prod.case_types')->insertOrIgnore(['case_type_id' => 1] + $named);
        DB::table('prod.patient_classes')->insertOrIgnore(['patient_class_id' => 1] + $named);
        DB::table('prod.case_statuses')->insertOrIgnore(['status_id' => 1] + $named);
    }

    /**
     * @param  array<string,mixed>|null  $metrics  null leaves the case without a metrics row
     * @param  array<string,mixed>|null  $log  null leaves the case without an OR log
     */
    private function orCase(Carbon $start, ?array $metrics = null, ?array $log = null): int
    {
        $this->orReferences();

        $caseId = DB::table('prod.or_cases')->insertGetId([
            'patient_id' => Str::random(8), 'surgery_date' => $start->toDateString(), 'room_id' => 1, 'location_id' => 1,
            'primary_surgeon_id' => 1, 'case_service_id' => 1, 'scheduled_start_time' => $start, 'scheduled_duration' => 120,
            'record_create_date' => $start, 'status_id' => 1, 'asa_rating_id' => 1, 'case_type_id' => 1,
            'case_class_id' => 1, 'patient_class_id' => 1,
        ], 'case_id');

        if ($metrics !== null) {
            DB::table('prod.case_metrics')->insert(['case_id' => $caseId] + $metrics);
        }
        if ($log !== null) {
            DB::table('prod.or_logs')->insert(['case_id' => $caseId, 'tracking_date' => $start->toDateString(), 'primary_procedure' => 'Test'] + $log);
        }

        return $caseId;
    }

    /** @param  array<string,mixed>|null  $usage  null leaves the block without recorded utilization */
    private function block(Carbon $date, ?array $usage = null): int
    {
        $this->orReferences();

        $blockId = DB::table('prod.block_templates')->insertGetId([
            'room_id' => 1, 'service_id' => 1, 'surgeon_id' => 1, 'block_date' => $date->toDateString(),
            'start_time' => '07:30', 'end_time' => '15:30', 'title' => 'Block', 'abbreviation' => 'BLK',
        ], 'block_id');

        if ($usage !== null) {
            DB::table('prod.block_utilization')->insert($usage + [
                'block_id' => $blockId, 'date' => $date->toDateString(), 'service_id' => 1, 'location_id' => 1,
                'scheduled_minutes' => 480, 'actual_minutes' => 360, 'utilization_percentage' => 75,
                'cases_scheduled' => 4, 'cases_performed' => 4, 'prime_time_percentage' => 80, 'non_prime_time_percentage' => 20,
            ]);
        }

        return $blockId;
    }
}
