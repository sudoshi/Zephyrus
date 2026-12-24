<?php

namespace Database\Seeders;

use App\Models\Encounter;
use App\Models\Safety\ClinicalHandoff;
use App\Models\Safety\EncounterEquityProfile;
use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Safety\HroSafetyHuddle;
use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Safety\SafetySurveillanceProfile;
use App\Models\Safety\SepsisBundle;
use App\Models\Unit;
use App\Services\Safety\HroLearningAndPssmService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Idempotent demo seeder populating Phases 3 & 4 Inpatient Clinical Safety
 * workspaces: Harm Prevention, NEWS2/SEP-1 Deterioration, I-PASS Handoffs,
 * Tier 1-4 HRO Safety Huddles, HRO Good Catch Ledger & CMS PSSM 5-Domain
 * Attestations, Health Equity & SDOH Cohort, Discharge-Clock Precision, and
 * Nightingale Condition-Help Escalations.
 */
class InpatientSafetyDemoSeeder extends Seeder
{
    public function run(): void
    {
        $units = Unit::query()
            ->where('is_deleted', false)
            ->whereIn('type', ['icu', 'step_down', 'med_surg'])
            ->orderBy('unit_id')
            ->limit(6)
            ->get();

        if ($units->isEmpty()) {
            return;
        }

        $encounters = Encounter::query()
            ->active()
            ->whereIn('unit_id', $units->pluck('unit_id'))
            ->orderBy('encounter_id')
            ->limit(60)
            ->get();

        if ($encounters->isEmpty()) {
            return;
        }

        // 1. Phase 3b — Harm Prevention Surveillance Profiles
        if (SafetySurveillanceProfile::query()->where('is_deleted', false)->count() === 0) {
            foreach ($encounters->take(18) as $idx => $enc) {
                SafetySurveillanceProfile::query()->create([
                    'profile_uuid' => (string) Str::uuid(),
                    'encounter_id' => $enc->encounter_id,
                    'unit_id' => $enc->unit_id,
                    'bed_id' => $enc->bed_id,
                    'patient_ref' => $enc->patient_ref ?? 'ENC-'.$enc->encounter_id,
                    'foley_catheter_present' => $idx % 3 === 0,
                    'foley_inserted_at' => $idx % 3 === 0 ? now()->subDays(3) : null,
                    'foley_indication_reviewed_at' => $idx % 6 === 0 ? now()->subHours(30) : now()->subHours(6),
                    'foley_removal_eligible' => $idx % 6 === 0,
                    'central_line_present' => $idx % 4 === 0,
                    'central_line_inserted_at' => $idx % 4 === 0 ? now()->subDays(4) : null,
                    'central_line_dressing_due_at' => $idx % 8 === 0 ? now()->subHours(4) : now()->addDays(2),
                    'chg_bath_completed_at' => now()->subHours(10),
                    'fall_risk_score' => $idx % 3 === 1 ? 65 : 30,
                    'fall_risk_level' => $idx % 3 === 1 ? 'high' : 'low',
                    'sedating_med_flag' => $idx % 5 === 0,
                    'bed_alarm_active' => $idx % 3 === 1,
                    'sitter_assigned' => $idx === 1,
                    'braden_score' => $idx % 4 === 1 ? 12 : 18,
                    'last_repositioned_at' => $idx % 4 === 1 ? now()->subMinutes(150) : now()->subMinutes(45),
                    'reposition_interval_minutes' => 120,
                    'skin_assessment_at' => now()->subHours(4),
                    'suicide_risk_level' => $idx === 2 ? 'high' : 'none',
                    'ligature_safe_verified' => $idx === 2 ? false : true,
                    'continuous_observation' => $idx === 2,
                    'high_alert_med_classes' => $idx % 2 === 0 ? ['anticoagulant', 'insulin_drip'] : [],
                    'high_alert_double_check_due' => $idx === 4,
                    'anticoag_lab_overdue' => $idx === 6,
                    'bcma_compliance_pct' => 97.4,
                    'admission_med_rec_completed' => $idx !== 7,
                    'discharge_med_rec_completed' => $idx % 3 === 0,
                    'is_deleted' => false,
                ]);
            }
        }

        // 2. Phase 3a — Inpatient NEWS2 Deterioration & Live SEP-1 Sepsis Bundles
        if (InpatientDeteriorationEvent::query()->where('is_deleted', false)->count() === 0) {
            $cases = [
                ['rr' => 26, 'spo2' => 90, 'scale' => 'scale_1', 'o2' => true, 'sbp' => 88, 'hr' => 122, 'temp' => 38.9, 'acvpu' => 'confusion', 'score' => 13, 'red' => true, 'band' => 'high', 'rrt' => 'dispatched'],
                ['rr' => 22, 'spo2' => 91, 'scale' => 'scale_1', 'o2' => true, 'sbp' => 104, 'hr' => 108, 'temp' => 38.3, 'acvpu' => 'alert', 'score' => 8, 'red' => true, 'band' => 'high', 'rrt' => 'triggered'],
                ['rr' => 20, 'spo2' => 90, 'scale' => 'scale_2', 'o2' => true, 'sbp' => 118, 'hr' => 94, 'temp' => 37.1, 'acvpu' => 'alert', 'score' => 3, 'red' => false, 'band' => 'low', 'rrt' => 'none'],
                ['rr' => 18, 'spo2' => 97, 'scale' => 'scale_1', 'o2' => false, 'sbp' => 124, 'hr' => 76, 'temp' => 36.8, 'acvpu' => 'alert', 'score' => 0, 'red' => false, 'band' => 'low', 'rrt' => 'none'],
            ];

            foreach ($cases as $idx => $c) {
                $enc = $encounters[$idx] ?? $encounters->first();
                InpatientDeteriorationEvent::query()->create([
                    'deterioration_uuid' => (string) Str::uuid(),
                    'encounter_id' => $enc->encounter_id,
                    'unit_id' => $enc->unit_id,
                    'bed_id' => $enc->bed_id,
                    'patient_ref' => $enc->patient_ref ?? 'ENC-'.$enc->encounter_id,
                    'respiratory_rate' => $c['rr'],
                    'spo2' => $c['spo2'],
                    'spo2_scale' => $c['scale'],
                    'supplemental_o2' => $c['o2'],
                    'systolic_bp' => $c['sbp'],
                    'heart_rate' => $c['hr'],
                    'temperature_c' => $c['temp'],
                    'acvpu' => $c['acvpu'],
                    'news2_score' => $c['score'],
                    'single_param_red' => $c['red'],
                    'risk_band' => $c['band'],
                    'completeness' => 'complete',
                    'missing_vitals' => [],
                    'rrt_status' => $c['rrt'],
                    'rrt_triggered_at' => $c['rrt'] !== 'none' ? now()->subMinutes(18) : null,
                    'observed_at' => now()->subMinutes(12 + $idx * 10),
                    'is_deleted' => false,
                ]);
            }
        }

        if (SepsisBundle::query()->where('is_deleted', false)->count() === 0) {
            $e0 = $encounters[0];
            $e1 = $encounters[1] ?? $e0;
            SepsisBundle::query()->create([
                'bundle_uuid' => (string) Str::uuid(),
                'encounter_id' => $e0->encounter_id,
                'unit_id' => $e0->unit_id,
                'patient_ref' => $e0->patient_ref ?? 'ENC-'.$e0->encounter_id,
                'time_zero_at' => now()->subMinutes(135),
                'trigger_source' => 'news2_screen',
                'status' => 'active',
                'lactate_drawn_at' => now()->subMinutes(110),
                'lactate_value' => 4.2,
                'blood_cultures_at' => now()->subMinutes(105),
                'broad_spectrum_abx_at' => null,
                'fluids_initiated_at' => now()->subMinutes(90),
                'hypotension_or_lactate_ge4' => true,
                'owner_name' => 'RRT Charge RN',
                'notes' => 'STAT broad-spectrum piperacillin-tazobactam pending bedside hang.',
                'is_deleted' => false,
            ]);
            SepsisBundle::query()->create([
                'bundle_uuid' => (string) Str::uuid(),
                'encounter_id' => $e1->encounter_id,
                'unit_id' => $e1->unit_id,
                'patient_ref' => $e1->patient_ref ?? 'ENC-'.$e1->encounter_id,
                'time_zero_at' => now()->subMinutes(40),
                'trigger_source' => 'lab_lactate',
                'status' => 'active',
                'lactate_drawn_at' => now()->subMinutes(30),
                'lactate_value' => 2.6,
                'blood_cultures_at' => now()->subMinutes(20),
                'broad_spectrum_abx_at' => now()->subMinutes(15),
                'hypotension_or_lactate_ge4' => false,
                'owner_name' => 'Unit Charge RN',
                'is_deleted' => false,
            ]);
        }

        // 3. Phase 3d — I-PASS Handoffs & Tier 1-4 HRO Huddles
        if (ClinicalHandoff::query()->where('is_deleted', false)->count() === 0) {
            $u0 = $units[0];
            $u1 = $units[1] ?? $u0;
            ClinicalHandoff::query()->create([
                'handoff_uuid' => (string) Str::uuid(),
                'encounter_id' => $encounters[0]->encounter_id,
                'from_unit_id' => $u0->unit_id,
                'to_unit_id' => $u1->unit_id,
                'patient_ref' => $encounters[0]->patient_ref ?? 'ENC-'.$encounters[0]->encounter_id,
                'handoff_type' => 'shift_change',
                'illness_severity' => 'watcher',
                'patient_summary' => 'Sepsis watch on broad-spectrum antimicrobials; lactate trending down from 4.2 to 2.9.',
                'action_list' => ['Repeat lactate at 14:00', 'Confirm blood culture speciation with micro'],
                'situational_awareness' => 'If MAP < 65 mmHg after 30 mL/kg bolus, initiate norepinephrine and notify ICU fellow.',
                'status' => 'sent',
                'sender_name' => 'Day Shift RN',
                'sent_at' => now()->subMinutes(25),
                'is_deleted' => false,
            ]);
        }

        if (HroSafetyHuddle::query()->where('is_deleted', false)->count() === 0) {
            $u0 = $units[0];
            $huddle1 = HroSafetyHuddle::query()->create([
                'huddle_uuid' => (string) Str::uuid(),
                'tier' => 1,
                'unit_id' => $u0->unit_id,
                'shift' => 'day',
                'huddle_date' => now()->toDateString(),
                'status' => 'completed',
                'facilitator_name' => 'Unit Charge RN',
                'lookback_24h_summary' => 'Zero falls; 1 medication near-miss caught via BCMA dual-verify.',
                'lookahead_24h_risks' => 'Two high-fall-risk patients and one Foley removal review overdue.',
                'staffing_safety_status' => 'amber',
                'equipment_status' => 'green',
                'safety_events_count' => 0,
                'good_catches_count' => 2,
                'completed_at' => now()->subHours(2),
                'is_deleted' => false,
            ]);
            HroSafetyHuddle::query()->create([
                'huddle_uuid' => (string) Str::uuid(),
                'tier' => 3,
                'unit_id' => null,
                'service_line' => 'House-Wide Executive',
                'shift' => 'day',
                'huddle_date' => now()->toDateString(),
                'status' => 'completed',
                'facilitator_name' => 'Chief Nursing Officer',
                'lookback_24h_summary' => '100% Tier 1 huddle attendance; EVS terminal-clean turnaround improved by 9 min.',
                'lookahead_24h_risks' => 'Elevated med-surg acuity + 2 SEP-1 active bundles under close watch.',
                'staffing_safety_status' => 'amber',
                'equipment_status' => 'green',
                'safety_events_count' => 1,
                'good_catches_count' => 4,
                'completed_at' => now()->subHour(),
                'is_deleted' => false,
            ]);

            HroSafetyEscalation::query()->create([
                'escalation_uuid' => (string) Str::uuid(),
                'hro_safety_huddle_id' => $huddle1->hro_safety_huddle_id,
                'source_tier' => 1,
                'target_tier' => 3,
                'unit_id' => $u0->unit_id,
                'category' => 'medication',
                'severity' => 'warning',
                'title' => 'Delay in STAT sepsis piperacillin-tazobactam dispense from central IV room',
                'description' => 'Unit requested prioritization on central IV queue for active SEP-1 bundle.',
                'owner_name' => 'Pharmacy Manager',
                'status' => 'closed_loop_verified',
                'resolution_note' => 'Added direct sepsis STAT flag to central IV board; bedside delivery in 14 minutes.',
                'resolved_at' => now()->subMinutes(35),
                'frontline_feedback_sent_at' => now()->subMinutes(20),
                'is_deleted' => false,
            ]);
        }

        // 4. Phase 4a — HRO Good Catch / Safety Event Ledger & CMS PSSM Domains
        app(HroLearningAndPssmService::class)->workspace();

        if (HroSafetyEvent::query()->count() === 0) {
            $u0 = $units[0];
            $u1 = $units[1] ?? $u0;
            HroSafetyEvent::query()->create([
                'event_code' => 'HRO-DEMO-001',
                'unit_id' => $u0->unit_id,
                'encounter_id' => $encounters[0]->encounter_id,
                'event_type' => 'good_catch',
                'harm_level' => 'B_near_miss_no_reach',
                'category' => 'medication',
                'summary' => 'Bedside RN caught duplicate weight-based unfractionated heparin bolus order during shift transfer before administration.',
                'immediate_action' => 'Held bolus, verified active anti-Xa protocol with clinical pharmacist, discontinued duplicate order.',
                'contributing_factors' => ['transition_of_care', 'duplicate_order_set'],
                'reported_by_role' => 'bedside_nurse',
                'anonymous' => false,
                'status' => 'triaged',
                'candor_activated' => false,
                'candor_status' => 'not_applicable',
                'feedback_to_reporter' => 'Thank you for this Good Catch — Pharmacy Informatics is adding a hard duplicate-anticoagulant alert.',
                'feedback_sent_at' => now()->subHours(3),
                'reported_at' => now()->subHours(8),
            ]);

            HroSafetyEvent::query()->create([
                'event_code' => 'HRO-DEMO-002',
                'unit_id' => $u1->unit_id,
                'encounter_id' => $encounters[1]->encounter_id ?? $encounters[0]->encounter_id,
                'event_type' => 'precursor_safety',
                'harm_level' => 'D_monitoring_required',
                'category' => 'handoff',
                'summary' => 'Delayed recognition of evening supplemental O2 escalation during ED-to-MedSurg verbal handoff.',
                'immediate_action' => 'Completed structured I-PASS bedside read-back and placed patient on continuous pulse oximetry.',
                'contributing_factors' => ['unstructured_handoff', 'surge_crowding'],
                'reported_by_role' => 'charge_nurse',
                'anonymous' => false,
                'status' => 'rca_active',
                'candor_activated' => true,
                'candor_status' => 'family_met',
                'rca_summary' => 'Unit transitioning 100% of ED admits to mandatory I-PASS electronic sign-off.',
                'reported_at' => now()->subDays(2),
            ]);

            HroSafetyEvent::query()->create([
                'event_code' => 'HRO-DEMO-003',
                'unit_id' => $u0->unit_id,
                'event_type' => 'good_catch',
                'harm_level' => 'A_unsafe_condition',
                'category' => 'behavioral_ligature',
                'summary' => 'Identified unanchored IV pole bracket in behavioral safety observation room prior to patient rooming.',
                'immediate_action' => 'Facilities removed bracket and verified room ligature-safe checklist before placement.',
                'contributing_factors' => ['environmental_readiness'],
                'reported_by_role' => 'evs',
                'anonymous' => false,
                'status' => 'closed',
                'feedback_to_reporter' => 'Added bracket check to EVS behavioral-room terminal-clean sign-off.',
                'feedback_sent_at' => now()->subDays(1),
                'reported_at' => now()->subDays(3),
                'closed_at' => now()->subDays(1),
            ]);
        }

        // 5. Phase 4b — Health Equity & SDOH Stratified Cohort (n >= 5 per major stratum + small suppressed cell demo)
        if (EncounterEquityProfile::query()->count() === 0) {
            foreach ($encounters->take(54) as $idx => $enc) {
                $isNonEnglishGap = $idx < 8;
                $isNonEnglishCovered = $idx >= 8 && $idx < 18;
                $race = match (true) {
                    $idx < 16 => 'hispanic_latino',
                    $idx < 28 => 'black_african_american',
                    $idx < 44 => 'white',
                    $idx < 51 => 'asian',
                    default => 'aian_nhpi', // 3 encounters -> exercises n < 5 privacy suppression!
                };
                $payer = match ($idx % 4) {
                    0 => 'medicaid',
                    1 => 'medicare',
                    2 => 'commercial',
                    default => 'dual_eligible',
                };
                $sdoh = [];
                if ($idx % 3 === 0) {
                    $sdoh[] = 'transportation';
                }
                if ($idx % 4 === 0) {
                    $sdoh[] = 'pharmacy_access';
                }
                if ($isNonEnglishGap) {
                    $sdoh[] = 'health_literacy';
                }

                EncounterEquityProfile::query()->create([
                    'encounter_id' => $enc->encounter_id,
                    'unit_id' => $enc->unit_id,
                    'preferred_language' => ($isNonEnglishGap || $isNonEnglishCovered) ? 'es' : 'en',
                    'interpreter_needed' => $isNonEnglishGap || $isNonEnglishCovered,
                    'interpreter_provided' => $isNonEnglishCovered,
                    'race_ethnicity_group' => $race,
                    'payer_group' => $payer,
                    'sdoh_barriers' => $sdoh,
                    'ed_wait_minutes' => $isNonEnglishGap ? 58 : 29,
                    'boarding_hours' => $isNonEnglishGap ? 6.4 : 2.3,
                    'sep1_compliant' => $isNonEnglishGap ? ($idx % 2 === 0) : ($idx % 10 !== 0),
                    'discharge_delay_hours' => in_array('transportation', $sdoh, true) ? 7.2 : 1.9,
                    'readmitted_30d' => $isNonEnglishGap ? ($idx % 3 === 0) : ($idx % 11 === 0),
                ]);
            }
        }

        // 6. Phase 4c — Discharge-Clock Precision, EDD Smoothing & Nightingale Condition-Help Bridge
        foreach ($encounters->take(24) as $idx => $enc) {
            $edd = match ($idx % 3) {
                0 => 'green',
                1 => 'yellow',
                default => 'red',
            };
            DB::table('prod.encounters')
                ->where('encounter_id', $enc->encounter_id)
                ->update([
                    'edd_status' => $edd,
                    'target_discharge_before_11am' => $edd === 'green',
                    'virtual_discharge_nurse_assigned' => $edd === 'green' || $idx % 4 === 0,
                    'discharge_order_at' => $edd === 'green' ? now()->subMinutes(35 + ($idx * 3)) : null,
                    'external_bed_assigned_at' => $idx % 5 === 0 ? now()->subHours(2) : null,
                    'teach_back_completed_at' => ($edd === 'green' || $idx % 2 === 0) ? now()->subHours(3) : null,
                ]);
        }

        if (FamilySafetyEscalation::query()->count() === 0) {
            $u0 = $units[0];
            $u1 = $units[1] ?? $u0;

            $hroEsc = HroSafetyEscalation::query()->create([
                'escalation_uuid' => (string) Str::uuid(),
                'source_tier' => 1,
                'target_tier' => 3,
                'unit_id' => $u0->unit_id,
                'category' => 'patient_safety',
                'severity' => 'critical',
                'title' => 'Family Speak-Up (clinical worsening)',
                'description' => 'Spouse reports sudden new confusion and increased shortness of breath via Nightingale Condition Help.',
                'owner_name' => 'House Supervisor / RRT',
                'status' => 'open',
                'is_deleted' => false,
            ]);

            FamilySafetyEscalation::query()->create([
                'encounter_id' => $encounters[0]->encounter_id,
                'unit_id' => $u0->unit_id,
                'source_channel' => 'nightingale_app',
                'concern_category' => 'clinical_worsening',
                'urgency' => 'condition_help_stat',
                'summary' => 'Spouse reports sudden new confusion and increased shortness of breath via Nightingale Condition Help.',
                'teach_back_gap' => false,
                'status' => 'open',
                'escalated_hro_escalation_id' => $hroEsc->hro_safety_escalation_id,
            ]);

            FamilySafetyEscalation::query()->create([
                'encounter_id' => $encounters[1]->encounter_id ?? $encounters[0]->encounter_id,
                'unit_id' => $u1->unit_id,
                'source_channel' => 'family_portal',
                'concern_category' => 'discharge_confusion',
                'urgency' => 'urgent',
                'summary' => 'Family uncertain about new anticoagulation dosing schedule at discharge; requested Spanish interpreter teach-back.',
                'teach_back_gap' => true,
                'status' => 'resolved',
                'acknowledged_at' => now()->subHours(2),
                'resolved_at' => now()->subHour(),
                'resolution_note' => 'Virtual Discharge Nurse + Spanish medical interpreter completed teach-back with printed action plan.',
            ]);
        }
    }
}
