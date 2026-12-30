<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Hospital branding: one profile per organization, with an optional override
 * per facility. Brand is presentation only (logo area, sign-in, header accent,
 * active navigation marker, report headers) and never drives status colours.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hosp_org.brand_profiles', function (Blueprint $table): void {
            $table->bigIncrements('brand_profile_id');
            $table->unsignedBigInteger('organization_id');
            $table->unsignedBigInteger('facility_id')->nullable();
            $table->string('display_name', 120)->nullable();
            $table->string('brand_color', 7)->nullable();
            $table->string('secondary_color', 7)->nullable();
            $table->string('logo_light_path', 255)->nullable();
            $table->string('logo_light_mime', 40)->nullable();
            $table->string('logo_dark_path', 255)->nullable();
            $table->string('logo_dark_mime', 40)->nullable();
            $table->string('mark_path', 255)->nullable();
            $table->string('mark_mime', 40)->nullable();
            $table->unsignedInteger('asset_version')->default(0);
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('organization_id')
                ->references('organization_id')->on('hosp_org.organizations')
                ->cascadeOnDelete();
            $table->foreign('facility_id')
                ->references('facility_id')->on('hosp_org.facilities')
                ->cascadeOnDelete();
        });

        // One live organization-level profile per organization, and one live
        // override per facility. Reset soft-deletes, so both are partial.
        DB::statement('CREATE UNIQUE INDEX brand_profiles_org_unique ON hosp_org.brand_profiles (organization_id) WHERE facility_id IS NULL AND deleted_at IS NULL');
        DB::statement('CREATE UNIQUE INDEX brand_profiles_facility_unique ON hosp_org.brand_profiles (facility_id) WHERE facility_id IS NOT NULL AND deleted_at IS NULL');
        DB::statement("ALTER TABLE hosp_org.brand_profiles ADD CONSTRAINT brand_profiles_brand_color_hex CHECK (brand_color IS NULL OR brand_color ~ '^#[0-9a-f]{6}$')");
        DB::statement("ALTER TABLE hosp_org.brand_profiles ADD CONSTRAINT brand_profiles_secondary_color_hex CHECK (secondary_color IS NULL OR secondary_color ~ '^#[0-9a-f]{6}$')");
    }

    public function down(): void
    {
        Schema::dropIfExists('hosp_org.brand_profiles');
    }
};
