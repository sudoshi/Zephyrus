<?php

namespace Tests\Unit\Services\Home;

use App\Models\Home\HomeEpisode;
use App\Models\Home\HomeProgram;
use App\Models\Home\RpmEnrollment;
use App\Models\Home\RpmKit;
use App\Models\Home\RpmObservation;
use App\Services\Home\HewsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class HewsServiceSafetyTest extends TestCase
{
    use RefreshDatabase;

    private function createEpisodeWithEnrollment(array $monitoringPlan = []): array
    {
        $program = HomeProgram::query()->firstOrCreate(
            ['code' => 'ahcah_acute'],
            [
                'program_uuid' => (string) Str::uuid(),
                'name' => 'Acute Hospital Care at Home',
                'program_type' => 'ahcah_acute',
                'is_active' => true,
            ],
        );

        $patientRef = 'HOME-SAFE-'.Str::upper(Str::random(5));

        $episode = HomeEpisode::query()->create([
            'episode_uuid' => (string) Str::uuid(),
            'home_program_id' => $program->home_program_id,
            'patient_ref' => $patientRef,
            'condition_code' => 'copd',
            'condition_label' => 'COPD Exacerbation',
            'admission_source' => 'ed_diversion',
            'status' => 'active',
            'acuity_tier' => 2,
            'service_zone' => 'north',
            'started_at' => now()->subDay(),
            'is_deleted' => false,
        ]);

        $kit = RpmKit::query()->create([
            'kit_uuid' => (string) Str::uuid(),
            'kit_code' => 'KIT-SAFE-'.Str::upper(Str::random(5)),
            'vendor' => 'Synthetic Health',
            'model' => 'SH-100',
            'status' => 'assigned',
            'connectivity' => 'cellular',
            'battery_pct' => 100,
        ]);

        $enrollment = RpmEnrollment::query()->create([
            'enrollment_uuid' => (string) Str::uuid(),
            'home_episode_id' => $episode->home_episode_id,
            'rpm_kit_id' => $kit->rpm_kit_id,
            'patient_ref' => $patientRef,
            'status' => 'active',
            'monitoring_plan' => $monitoringPlan,
            'is_deleted' => false,
        ]);

        return [$episode, $enrollment];
    }

    private function recordVital(RpmEnrollment $enrollment, string $loinc, float $value): void
    {
        RpmObservation::query()->create([
            'observation_uuid' => (string) Str::uuid(),
            'rpm_enrollment_id' => $enrollment->rpm_enrollment_id,
            'patient_ref' => $enrollment->patient_ref,
            'loinc_code' => $loinc,
            'display' => $loinc,
            'value' => $value,
            'unit' => 'unit',
            'quality_flag' => 'ok',
            'observed_at' => now()->subMinutes(10),
            'received_at' => now()->subMinutes(9),
            'is_deleted' => false,
        ]);
    }

    public function test_incomplete_vital_set_never_reports_low_risk(): void
    {
        [$episode, $enrollment] = $this->createEpisodeWithEnrollment();
        // Only one normal heart-rate reading; RR, SpO2, SBP, Temp are all missing.
        $this->recordVital($enrollment, '8867-4', 76.0);

        $result = app(HewsService::class)->computeForEpisode($episode);

        $this->assertNotNull($result);
        $this->assertSame('incomplete', $result['band']);
        $this->assertSame('incomplete', $result['completeness']);
        $this->assertSame(1, $result['observed_vital_count']);
        $this->assertContains('spo2', $result['missing_vitals']);
        $this->assertContains('systolic_bp', $result['missing_vitals']);
    }

    public function test_single_parameter_red_score_of_three_escalates_even_when_total_is_three(): void
    {
        [$episode, $enrollment] = $this->createEpisodeWithEnrollment();
        // Severe hypoxia (SpO2 88% -> 3 points); all other vitals normal (0 points).
        $this->recordVital($enrollment, '59408-5', 88.0);
        $this->recordVital($enrollment, '8867-4', 78.0);
        $this->recordVital($enrollment, '9279-1', 16.0);
        $this->recordVital($enrollment, '8480-6', 122.0);
        $this->recordVital($enrollment, '8310-5', 36.8);

        $result = app(HewsService::class)->computeForEpisode($episode);

        $this->assertNotNull($result);
        $this->assertSame(3, $result['score']);
        $this->assertTrue($result['single_param_red']);
        $this->assertSame('medium', $result['band']);
    }

    public function test_news2_scale_2_respects_copd_target_spo2_and_penalizes_hyperoxia_on_oxygen(): void
    {
        [$episode, $enrollment] = $this->createEpisodeWithEnrollment([
            'spo2_scale' => 'scale_2',
            'supplemental_o2' => true,
        ]);
        // SpO2 90% is target (0 pts) on Scale 2; supplemental O2 adds +2 pts -> total 2 -> low.
        $this->recordVital($enrollment, '59408-5', 90.0);
        $this->recordVital($enrollment, '8867-4', 78.0);
        $this->recordVital($enrollment, '9279-1', 16.0);
        $this->recordVital($enrollment, '8480-6', 120.0);
        $this->recordVital($enrollment, '8310-5', 36.9);

        $stable = app(HewsService::class)->computeForEpisode($episode);
        $this->assertSame('scale_2', $stable['spo2_scale']);
        $this->assertSame(2, $stable['score']);
        $this->assertFalse($stable['single_param_red']);
        $this->assertSame('low', $stable['band']);

        // SpO2 98% on supplemental O2 in hypercapnic COPD scores +3 (red single param) +2 O2 = 5 -> medium.
        $this->recordVital($enrollment, '59408-5', 98.0);
        $hyperoxic = app(HewsService::class)->computeForEpisode($episode);
        $this->assertTrue($hyperoxic['single_param_red']);
        $this->assertSame(5, $hyperoxic['score']);
        $this->assertSame('medium', $hyperoxic['band']);
    }

    public function test_new_confusion_acvpu_adds_three_points_and_triggers_red_single_parameter(): void
    {
        [$episode, $enrollment] = $this->createEpisodeWithEnrollment([
            'latest_acvpu' => 'confusion',
        ]);
        $this->recordVital($enrollment, '59408-5', 97.0);
        $this->recordVital($enrollment, '8867-4', 76.0);
        $this->recordVital($enrollment, '9279-1', 16.0);
        $this->recordVital($enrollment, '8480-6', 122.0);
        $this->recordVital($enrollment, '8310-5', 36.8);

        $result = app(HewsService::class)->computeForEpisode($episode);

        $this->assertSame(3, $result['score']);
        $this->assertTrue($result['single_param_red']);
        $this->assertSame('medium', $result['band']);
    }
}
