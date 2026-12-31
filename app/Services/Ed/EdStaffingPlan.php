<?php

declare(strict_types=1);

namespace App\Services\Ed;

use App\Services\Demo\FacilityTime;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** Recorded ED staffing for the shift that covers a given moment. */
class EdStaffingPlan
{
    /** @var array<string, array<string, array{required:int, scheduled:int, present:int}>> */
    private array $loaded = [];

    /**
     * Counts by role (rn, provider, tech). A role without a plan row is absent,
     * so callers must treat it as unknown rather than as zero.
     *
     * @return array<string, array{required:int, scheduled:int, present:int}>
     */
    public function covering(CarbonInterface $at): array
    {
        [$shift,$date] = FacilityTime::shift($at);

        return $this->loaded["{$date}/{$shift}"] ??= DB::table('prod.staffing_plans')
            ->whereIn('unit_id', DB::table('prod.units')->select('unit_id')->where('type', 'ed')->where('is_deleted', false))
            ->where('is_deleted', false)
            ->where('shift', $shift)
            ->whereDate('shift_date', $date)
            ->whereIn('role', ['rn', 'provider', 'tech'])
            ->selectRaw('role, SUM(required_count) AS required, SUM(scheduled_count) AS scheduled, SUM(actual_count) AS present')
            ->groupBy('role')
            ->get()
            ->mapWithKeys(fn (object $row): array => [(string) $row->role => [
                'required' => (int) $row->required,
                'scheduled' => (int) $row->scheduled,
                'present' => (int) $row->present,
            ]])
            ->all();
    }
}
