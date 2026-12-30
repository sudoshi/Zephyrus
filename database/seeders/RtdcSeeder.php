<?php

namespace Database\Seeders;

use App\Models\Bed;
use App\Models\Unit;
use App\Services\Deployment\CapabilityTagBackfiller;
use App\Support\Hospital\HospitalManifest;
use Illuminate\Database\Seeder;

class RtdcSeeder extends Seeder
{
    /** Restore the staffed roster on both a seed and an in-place demo refresh. */
    public function reconcileLiveBeds(): void
    {
        Bed::where('is_deleted', false)->whereIn('unit_id', Unit::where('is_deleted', true)->select('unit_id'))
            ->update(['is_deleted' => true]);

        $manifest = app(HospitalManifest::class);
        foreach (Unit::all() as $unit) {
            $beds = $unit->beds()->where('bed_type', '<>', 'reserve');
            $count = $beds->count();
            if (! $unit->is_deleted && $unit->type === 'ed' && ($ed = $manifest->unit((string) $unit->abbreviation))) {
                // The legacy ED pruned every available bay, retaining only occupied/dirty rows.
                $target = (int) $ed['staffed_bed_count'];
                $ids = Bed::where('unit_id', $unit->unit_id)->where('status', 'available')
                    ->where('bed_type', 'standard')->where('is_deleted', $count < $target)
                    ->orderBy('bed_id', $count < $target ? 'asc' : 'desc')
                    ->limit(abs($count - $target))->pluck('bed_id');
                Bed::whereIn('bed_id', $ids)->update(['is_deleted' => $count > $target]);
                $count = $beds->count();
                if ($count !== $target) {
                    throw new \RuntimeException('ED roster cannot be restored from the available bays.');
                }
            }
            if ($unit->staffed_bed_count !== $count) {
                $unit->update(['staffed_bed_count' => $count]);
            }
        }
    }

    /**
     * Seed the full Summit Regional unit roster (all 25 manifest units — 23
     * inpatient + ED + PERIOP) and their beds from the HospitalManifest single
     * source of truth. No unit/bed-count literals live here anymore.
     */
    public function run(): void
    {
        $manifest = app(HospitalManifest::class);
        $units = $manifest->units();

        // Idempotent: updateOrCreate keyed on the unit abbreviation (and bed label
        // per unit) so this is safe to run inside DatabaseSeeder on every
        // `php artisan db:seed` without accumulating duplicate units/beds. Syncing
        // (not just creating) makes adopted legacy rows — e.g. an old plain
        // "5 East" — converge on the manifest branding, type and bed count.
        foreach ($units as $u) {
            $unit = Unit::updateOrCreate(
                ['abbreviation' => $u['abbr']],
                [
                    'name' => $u['name'],
                    'type' => $u['type'],
                    'staffed_bed_count' => $u['staffed_bed_count'],
                    'ratio_floor' => (int) round($u['nurse_ratio'] ?? 4),
                    'is_deleted' => false,
                ]
            );

            for ($i = 1; $i <= $u['staffed_bed_count']; $i++) {
                Bed::firstOrCreate(
                    [
                        'unit_id' => $unit->unit_id,
                        'label' => sprintf('%s-%02d', $unit->abbreviation, $i),
                    ],
                    [
                        'status' => 'available',
                        'isolation_capable' => $i % 8 === 0,
                    ]
                );
            }

            // Adopted legacy units can carry more bed rows than the manifest staffs
            // (BedTrackingService counts bed ROWS, not staffed_bed_count). Soft-trim
            // the surplus, available beds only — never an occupied or dirty bed.
            $live = Bed::where('unit_id', $unit->unit_id)->where('is_deleted', false)->count();
            $surplus = $live - (int) $u['staffed_bed_count'];
            if ($surplus > 0) {
                Bed::where('unit_id', $unit->unit_id)
                    ->where('is_deleted', false)
                    ->where('status', 'available')
                    ->orderByDesc('bed_id')
                    ->limit($surplus)
                    ->update(['is_deleted' => true]);
            }
        }

        // Soft-delete any pre-existing units that are NOT in the manifest roster
        // (legacy 'SD', the old single 'ICU', etc.) so the live app shows only the
        // Summit 25. Additive/non-destructive: flips is_deleted, never DROPs rows.
        // virtual_home units are exempt: the Home Hospital virtual ward is
        // deliberately NOT in the manifest (its slots must never inflate
        // manifest-derived physical denominators) and is owned by
        // HomeHospitalDemoSeeder — see docs/home-hospital/HOME-HOSPITAL-BUILD-PROMPT.md.
        $manifestAbbrs = $manifest->unitAbbrs();
        Unit::whereNotIn('abbreviation', $manifestAbbrs)
            ->where('type', '!=', 'virtual_home')
            ->where('is_deleted', false)
            ->update(['is_deleted' => true]);
        $this->reconcileLiveBeds();

        // Seed default capability tags onto the freshly-created beds from each unit's
        // acuity/service line. Non-destructive: beds already carrying tags are untouched.
        app(CapabilityTagBackfiller::class)->backfillFromManifest();
    }
}
