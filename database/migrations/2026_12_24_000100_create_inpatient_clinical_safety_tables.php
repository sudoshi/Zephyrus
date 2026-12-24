<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 3b: Live Unit Nursing-Sensitive Harm Prevention Profiles (NDNQI / Magnet)
        if (! Schema::hasTable('prod.safety_surveillance_profiles')) {
            Schema::create('prod.safety_surveillance_profiles', function (Blueprint $table): void {
                $table->id('safety_profile_id');
                $table->uuid('profile_uuid')->unique();
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->unsignedBigInteger('unit_id')->index();
                $table->unsignedBigInteger('bed_id')->nullable();
                $table->string('patient_ref', 80)->index();

                // CAUTI
                $table->boolean('foley_catheter_present')->default(false);
                $table->timestampTz('foley_inserted_at')->nullable();
                $table->timestampTz('foley_indication_reviewed_at')->nullable();
                $table->boolean('foley_removal_eligible')->default(false);

                // CLABSI
                $table->boolean('central_line_present')->default(false);
                $table->timestampTz('central_line_inserted_at')->nullable();
                $table->timestampTz('central_line_dressing_due_at')->nullable();
                $table->timestampTz('chg_bath_completed_at')->nullable();

                // Falls with Injury
                $table->unsignedSmallInteger('fall_risk_score')->nullable();
                $table->string('fall_risk_level', 20)->default('low'); // low|moderate|high
                $table->boolean('sedating_med_flag')->default(false);
                $table->boolean('bed_alarm_active')->default(false);
                $table->boolean('sitter_assigned')->default(false);

                // HAPI (Pressure Injury)
                $table->unsignedSmallInteger('braden_score')->nullable();
                $table->timestampTz('last_repositioned_at')->nullable();
                $table->unsignedSmallInteger('reposition_interval_minutes')->default(120);
                $table->timestampTz('skin_assessment_at')->nullable();

                // Suicide / Behavioral Safety
                $table->string('suicide_risk_level', 20)->default('none'); // none|low|moderate|high
                $table->boolean('ligature_safe_verified')->default(false);
                $table->boolean('continuous_observation')->default(false);

                // High-Alert Meds & Med Rec (ISMP / NPSG)
                $table->jsonb('high_alert_med_classes')->default('[]');
                $table->boolean('high_alert_double_check_due')->default(false);
                $table->boolean('anticoag_lab_overdue')->default(false);
                $table->decimal('bcma_compliance_pct', 5, 2)->nullable();
                $table->boolean('admission_med_rec_completed')->default(true);
                $table->boolean('discharge_med_rec_completed')->default(false);

                $table->unsignedBigInteger('updated_by_user_id')->nullable();
                $table->jsonb('metadata')->default('{}');
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }

        // 3c: Life-safety bed-placement hard constraints on prod.bed_requests
        if (Schema::hasTable('prod.bed_requests')) {
            Schema::table('prod.bed_requests', function (Blueprint $table): void {
                if (! Schema::hasColumn('prod.bed_requests', 'isolation_class')) {
                    $table->string('isolation_class', 30)->default('none');
                }
                if (! Schema::hasColumn('prod.bed_requests', 'required_capabilities')) {
                    $table->jsonb('required_capabilities')->default('[]');
                }
                if (! Schema::hasColumn('prod.bed_requests', 'preferred_sex_cohort')) {
                    $table->string('preferred_sex_cohort', 20)->default('any');
                }
            });
        }

        // 3d: Structured I-PASS Clinical Handoffs
        if (! Schema::hasTable('prod.clinical_handoffs')) {
            Schema::create('prod.clinical_handoffs', function (Blueprint $table): void {
                $table->id('clinical_handoff_id');
                $table->uuid('handoff_uuid')->unique();
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->unsignedBigInteger('from_unit_id')->nullable()->index();
                $table->unsignedBigInteger('to_unit_id')->nullable()->index();
                $table->string('patient_ref', 80)->index();
                $table->string('handoff_type', 40); // shift_change|ed_to_inpatient|or_pacu_to_unit|inter_unit_transfer|rapid_response
                $table->string('illness_severity', 20); // stable|watcher|unstable
                $table->text('patient_summary');
                $table->jsonb('action_list')->default('[]');
                $table->text('situational_awareness');
                $table->text('synthesis_by_receiver')->nullable();
                $table->string('status', 24)->default('sent'); // draft|sent|acknowledged
                $table->unsignedBigInteger('sender_user_id')->nullable();
                $table->string('sender_name', 120)->nullable();
                $table->unsignedBigInteger('receiver_user_id')->nullable();
                $table->string('receiver_name', 120)->nullable();
                $table->timestampTz('sent_at')->nullable();
                $table->timestampTz('acknowledged_at')->nullable();
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }

        // 3d: Tier 1-4 HRO Daily Safety Huddles & Closed-Loop Escalations
        if (! Schema::hasTable('prod.hro_safety_huddles')) {
            Schema::create('prod.hro_safety_huddles', function (Blueprint $table): void {
                $table->id('hro_safety_huddle_id');
                $table->uuid('huddle_uuid')->unique();
                $table->unsignedSmallInteger('tier'); // 1=Unit, 2=Service Line, 3=House, 4=Executive
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->string('service_line', 80)->nullable();
                $table->string('shift', 20)->default('day'); // day|evening|night
                $table->date('huddle_date')->index();
                $table->string('status', 20)->default('open'); // open|completed
                $table->string('facilitator_name', 120)->nullable();
                $table->text('lookback_24h_summary')->nullable();
                $table->text('lookahead_24h_risks')->nullable();
                $table->string('staffing_safety_status', 16)->default('green'); // green|amber|red
                $table->string('equipment_status', 16)->default('green'); // green|amber|red
                $table->unsignedInteger('safety_events_count')->default(0);
                $table->unsignedInteger('good_catches_count')->default(0);
                $table->timestampTz('completed_at')->nullable();
                $table->unsignedBigInteger('created_by_user_id')->nullable();
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }

        if (! Schema::hasTable('prod.hro_safety_escalations')) {
            Schema::create('prod.hro_safety_escalations', function (Blueprint $table): void {
                $table->id('hro_safety_escalation_id');
                $table->uuid('escalation_uuid')->unique();
                $table->unsignedBigInteger('hro_safety_huddle_id')->nullable()->index();
                $table->unsignedSmallInteger('source_tier')->default(1);
                $table->unsignedSmallInteger('target_tier')->default(2);
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->string('category', 40); // patient_safety|staffing|infection_control|medication|equipment|flow|good_catch
                $table->string('severity', 20)->default('warning'); // watch|warning|critical
                $table->string('title', 180);
                $table->text('description')->nullable();
                $table->string('owner_name', 120)->nullable();
                $table->string('status', 30)->default('open'); // open|in_progress|resolved|closed_loop_verified
                $table->text('resolution_note')->nullable();
                $table->timestampTz('frontline_feedback_sent_at')->nullable();
                $table->timestampTz('resolved_at')->nullable();
                $table->unsignedBigInteger('created_by_user_id')->nullable();
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }

        // 3a: Inpatient NEWS2 Deterioration Surveillance & Live SEP-1 Sepsis Bundles
        if (! Schema::hasTable('prod.inpatient_deterioration_events')) {
            Schema::create('prod.inpatient_deterioration_events', function (Blueprint $table): void {
                $table->id('deterioration_event_id');
                $table->uuid('deterioration_uuid')->unique();
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->unsignedBigInteger('unit_id')->index();
                $table->unsignedBigInteger('bed_id')->nullable();
                $table->string('patient_ref', 80)->index();
                $table->decimal('respiratory_rate', 5, 1)->nullable();
                $table->decimal('spo2', 5, 1)->nullable();
                $table->string('spo2_scale', 16)->default('scale_1'); // scale_1|scale_2
                $table->boolean('supplemental_o2')->default(false);
                $table->decimal('systolic_bp', 5, 1)->nullable();
                $table->decimal('heart_rate', 5, 1)->nullable();
                $table->decimal('temperature_c', 4, 1)->nullable();
                $table->string('acvpu', 20)->nullable(); // alert|confusion|voice|pain|unresponsive
                $table->unsignedSmallInteger('news2_score')->default(0);
                $table->boolean('single_param_red')->default(false);
                $table->string('risk_band', 24)->default('incomplete'); // incomplete|low|low_medium|medium|high
                $table->string('completeness', 16)->default('incomplete');
                $table->jsonb('missing_vitals')->default('[]');
                $table->string('rrt_status', 24)->default('none'); // none|triggered|dispatched|bedside|resolved
                $table->timestampTz('rrt_triggered_at')->nullable();
                $table->timestampTz('rrt_arrived_at')->nullable();
                $table->timestampTz('rrt_resolved_at')->nullable();
                $table->string('rrt_outcome', 40)->nullable();
                $table->timestampTz('observed_at')->index();
                $table->unsignedBigInteger('recorded_by_user_id')->nullable();
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }

        if (! Schema::hasTable('prod.sepsis_bundles')) {
            Schema::create('prod.sepsis_bundles', function (Blueprint $table): void {
                $table->id('sepsis_bundle_id');
                $table->uuid('bundle_uuid')->unique();
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->unsignedBigInteger('unit_id')->index();
                $table->string('patient_ref', 80)->index();
                $table->timestampTz('time_zero_at')->index();
                $table->string('trigger_source', 30)->default('news2_screen');
                $table->string('status', 20)->default('active'); // active|completed|excluded
                $table->timestampTz('lactate_drawn_at')->nullable();
                $table->decimal('lactate_value', 5, 2)->nullable();
                $table->timestampTz('repeat_lactate_at')->nullable();
                $table->timestampTz('blood_cultures_at')->nullable();
                $table->timestampTz('broad_spectrum_abx_at')->nullable();
                $table->timestampTz('fluids_initiated_at')->nullable();
                $table->timestampTz('fluids_completed_at')->nullable();
                $table->timestampTz('vasopressor_started_at')->nullable();
                $table->boolean('hypotension_or_lactate_ge4')->default(false);
                $table->string('owner_name', 120)->nullable();
                $table->text('notes')->nullable();
                $table->timestampTz('completed_at')->nullable();
                $table->boolean('is_deleted')->default(false);
                $table->timestampsTz();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('prod.sepsis_bundles');
        Schema::dropIfExists('prod.inpatient_deterioration_events');
        Schema::dropIfExists('prod.hro_safety_escalations');
        Schema::dropIfExists('prod.hro_safety_huddles');
        Schema::dropIfExists('prod.clinical_handoffs');
        Schema::dropIfExists('prod.safety_surveillance_profiles');

        if (Schema::hasTable('prod.bed_requests')) {
            Schema::table('prod.bed_requests', function (Blueprint $table): void {
                foreach (['isolation_class', 'required_capabilities', 'preferred_sex_cohort'] as $col) {
                    if (Schema::hasColumn('prod.bed_requests', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
