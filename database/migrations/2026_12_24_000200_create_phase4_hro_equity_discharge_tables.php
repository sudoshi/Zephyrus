<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('prod.hro_safety_events')) {
            Schema::create('prod.hro_safety_events', function (Blueprint $table) {
                $table->bigIncrements('hro_safety_event_id');
                $table->string('event_code', 32)->unique();
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->string('event_type', 32)->default('good_catch')->index();
                $table->string('harm_level', 32)->default('A_unsafe_condition');
                $table->string('category', 32)->default('other')->index();
                $table->text('summary');
                $table->text('immediate_action')->nullable();
                $table->jsonb('contributing_factors')->default(DB::raw("'[]'::jsonb"));
                $table->string('reported_by_role', 64)->nullable();
                $table->unsignedBigInteger('reported_by')->nullable();
                $table->boolean('anonymous')->default(false);
                $table->string('status', 32)->default('reported')->index();
                $table->boolean('candor_activated')->default(false);
                $table->string('candor_status', 32)->default('not_applicable');
                $table->text('rca_summary')->nullable();
                $table->unsignedBigInteger('linked_pdsa_cycle_id')->nullable()->index();
                $table->text('feedback_to_reporter')->nullable();
                $table->timestampTz('feedback_sent_at')->nullable();
                $table->timestampTz('reported_at')->useCurrent()->index();
                $table->timestampTz('closed_at')->nullable();
                $table->timestamps();

                $table->foreign('unit_id')
                    ->references('unit_id')
                    ->on('prod.units')
                    ->nullOnDelete();
                $table->foreign('encounter_id')
                    ->references('encounter_id')
                    ->on('prod.encounters')
                    ->nullOnDelete();
                $table->foreign('reported_by')
                    ->references('id')
                    ->on('prod.users')
                    ->nullOnDelete();
                $table->foreign('linked_pdsa_cycle_id')
                    ->references('pdsa_cycle_id')
                    ->on('prod.pdsa_cycles')
                    ->nullOnDelete();
            });
        }

        if (! Schema::hasTable('prod.pssm_domain_attestations')) {
            Schema::create('prod.pssm_domain_attestations', function (Blueprint $table) {
                $table->bigIncrements('pssm_domain_attestation_id');
                $table->unsignedSmallInteger('reporting_year')->index();
                $table->unsignedSmallInteger('domain_number');
                $table->string('domain_code', 48);
                $table->string('domain_title', 160);
                $table->jsonb('statement_checks')->default(DB::raw("'[]'::jsonb"));
                $table->string('attestation_status', 32)->default('in_progress');
                $table->string('executive_owner', 120)->nullable();
                $table->text('evidence_notes')->nullable();
                $table->unsignedBigInteger('attested_by')->nullable();
                $table->timestampTz('attested_at')->nullable();
                $table->timestamps();

                $table->unique(['reporting_year', 'domain_number'], 'uq_pssm_year_domain');
                $table->foreign('attested_by')
                    ->references('id')
                    ->on('prod.users')
                    ->nullOnDelete();
            });
        }

        if (! Schema::hasTable('prod.encounter_equity_profiles')) {
            Schema::create('prod.encounter_equity_profiles', function (Blueprint $table) {
                $table->bigIncrements('encounter_equity_profile_id');
                $table->unsignedBigInteger('encounter_id')->unique();
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->string('preferred_language', 16)->default('en')->index();
                $table->boolean('interpreter_needed')->default(false)->index();
                $table->boolean('interpreter_provided')->default(false);
                $table->string('race_ethnicity_group', 48)->default('declined_unknown')->index();
                $table->string('payer_group', 32)->default('commercial')->index();
                $table->jsonb('sdoh_barriers')->default(DB::raw("'[]'::jsonb"));
                $table->unsignedInteger('ed_wait_minutes')->nullable();
                $table->decimal('boarding_hours', 6, 2)->nullable();
                $table->boolean('sep1_compliant')->nullable();
                $table->decimal('discharge_delay_hours', 6, 2)->nullable();
                $table->boolean('readmitted_30d')->default(false);
                $table->timestamps();

                $table->foreign('encounter_id')
                    ->references('encounter_id')
                    ->on('prod.encounters')
                    ->cascadeOnDelete();
                $table->foreign('unit_id')
                    ->references('unit_id')
                    ->on('prod.units')
                    ->nullOnDelete();
            });
        }

        if (Schema::hasTable('prod.encounters')) {
            Schema::table('prod.encounters', function (Blueprint $table) {
                if (! Schema::hasColumn('prod.encounters', 'discharge_order_at')) {
                    $table->timestampTz('discharge_order_at')->nullable()->index();
                }
                if (! Schema::hasColumn('prod.encounters', 'external_bed_assigned_at')) {
                    $table->timestampTz('external_bed_assigned_at')->nullable();
                }
                if (! Schema::hasColumn('prod.encounters', 'edd_status')) {
                    $table->string('edd_status', 16)->default('yellow')->index();
                }
                if (! Schema::hasColumn('prod.encounters', 'target_discharge_before_11am')) {
                    $table->boolean('target_discharge_before_11am')->default(false);
                }
                if (! Schema::hasColumn('prod.encounters', 'virtual_discharge_nurse_assigned')) {
                    $table->boolean('virtual_discharge_nurse_assigned')->default(false);
                }
                if (! Schema::hasColumn('prod.encounters', 'teach_back_completed_at')) {
                    $table->timestampTz('teach_back_completed_at')->nullable();
                }
            });
        }

        if (! Schema::hasTable('prod.family_safety_escalations')) {
            Schema::create('prod.family_safety_escalations', function (Blueprint $table) {
                $table->bigIncrements('family_safety_escalation_id');
                $table->unsignedBigInteger('encounter_id')->nullable()->index();
                $table->unsignedBigInteger('unit_id')->nullable()->index();
                $table->string('source_channel', 32)->default('nightingale_app');
                $table->string('concern_category', 48)->index();
                $table->string('urgency', 32)->default('urgent')->index();
                $table->text('summary');
                $table->boolean('teach_back_gap')->default(false);
                $table->string('status', 32)->default('open')->index();
                $table->unsignedBigInteger('escalated_hro_escalation_id')->nullable();
                $table->unsignedBigInteger('linked_safety_event_id')->nullable();
                $table->unsignedBigInteger('acknowledged_by')->nullable();
                $table->timestampTz('acknowledged_at')->nullable();
                $table->unsignedBigInteger('resolved_by')->nullable();
                $table->timestampTz('resolved_at')->nullable();
                $table->text('resolution_note')->nullable();
                $table->timestamps();

                $table->foreign('encounter_id')
                    ->references('encounter_id')
                    ->on('prod.encounters')
                    ->nullOnDelete();
                $table->foreign('unit_id')
                    ->references('unit_id')
                    ->on('prod.units')
                    ->nullOnDelete();
                $table->foreign('escalated_hro_escalation_id')
                    ->references('hro_safety_escalation_id')
                    ->on('prod.hro_safety_escalations')
                    ->nullOnDelete();
                $table->foreign('linked_safety_event_id')
                    ->references('hro_safety_event_id')
                    ->on('prod.hro_safety_events')
                    ->nullOnDelete();
                $table->foreign('acknowledged_by')
                    ->references('id')
                    ->on('prod.users')
                    ->nullOnDelete();
                $table->foreign('resolved_by')
                    ->references('id')
                    ->on('prod.users')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('prod.family_safety_escalations');

        if (Schema::hasTable('prod.encounters')) {
            Schema::table('prod.encounters', function (Blueprint $table) {
                $cols = array_values(array_filter([
                    'discharge_order_at',
                    'external_bed_assigned_at',
                    'edd_status',
                    'target_discharge_before_11am',
                    'virtual_discharge_nurse_assigned',
                    'teach_back_completed_at',
                ], fn (string $c): bool => Schema::hasColumn('prod.encounters', $c)));

                if ($cols !== []) {
                    $table->dropColumn($cols);
                }
            });
        }

        Schema::dropIfExists('prod.encounter_equity_profiles');
        Schema::dropIfExists('prod.pssm_domain_attestations');
        Schema::dropIfExists('prod.hro_safety_events');
    }
};
