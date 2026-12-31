<?php

namespace Tests\Feature\Demo;

use App\Models\Bed;
use App\Models\Unit;
use App\Services\AcuityService;
use App\Support\Hospital\HospitalManifest;
use Database\Seeders\CaseManagementSeeder;
use Database\Seeders\CommandCenterDemoSeeder;
use Database\Seeders\DemoTuningSeeder;
use Database\Seeders\RtdcSeeder;
use Database\Seeders\StaffingReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SummitCapacityTest extends TestCase
{
    use RefreshDatabase;

    public function test_refresh_repairs_the_legacy_inventory_and_leaves_adult_medicine_headroom(): void
    {
        $this->seed([RtdcSeeder::class, StaffingReferenceSeeder::class, CaseManagementSeeder::class]);
        $legacy = Unit::create(['name' => 'Former ward', 'abbreviation' => 'OLD', 'type' => 'med_surg',
            'staffed_bed_count' => 1, 'ratio_floor' => 4, 'is_deleted' => true]);
        $stranded = Bed::create(['unit_id' => $legacy->unit_id, 'label' => 'OLD-01', 'status' => 'available']);
        $ed = Unit::where('type', 'ed')->firstOrFail();
        $ed->update(['staffed_bed_count' => 148]);
        $live = $ed->beds()->orderBy('bed_id')->limit(40)->pluck('bed_id');
        $ed->beds()->whereNotIn('bed_id', $live)->update(['is_deleted' => true]);

        $this->seed([CommandCenterDemoSeeder::class, DemoTuningSeeder::class]);
        $this->assertTrue($stranded->refresh()->is_deleted);
        $this->assertFalse(Bed::where('is_deleted', false)->whereHas('unit', fn ($q) => $q->where('is_deleted', true))->exists());
        $this->assertSame(50, $ed->refresh()->staffed_bed_count);
        foreach (Unit::all() as $unit) {
            $this->assertSame($unit->staffed_bed_count, $unit->beds()->where('bed_type', '<>', 'reserve')->count(), $unit->abbreviation);
        }

        $medicine = collect(app(HospitalManifest::class)->inpatientUnits())->where('service_line', 'adult_med_surg')->pluck('abbr');
        $accepting = Unit::whereIn('abbreviation', $medicine)->where('is_deleted', false)
            ->whereHas('beds', fn ($q) => $q->where('status', 'available')->where('bed_type', '<>', 'reserve'))
            ->get()->filter(fn ($unit) => app(AcuityService::class)->canAccept($unit->unit_id, 1));
        $this->assertGreaterThanOrEqual(2, $accepting->count());
        $this->assertFalse(DB::table('prod.encounters')->where('status', 'active')->where('created_by', 'demo-tuning')
            ->where('admitted_at', '<', now()->subDays(7))->exists());

        $requests = DB::table('prod.bed_requests')->where('created_by', 'seeder')->where('status', 'pending');
        $this->assertSame(12, $requests->count());
        $this->assertTrue((clone $requests)->where('required_unit_type', 'med_surg')->where('acuity_tier', 1)->exists());
        $this->assertFalse((clone $requests)->whereIn('service', ['Neonatology', 'Pediatrics'])->exists());
        $this->assertFalse((clone $requests)->where('created_at', '<', now()->subDay())->exists());
    }
}
