<?php

declare(strict_types=1);

namespace App\Services\Ed;

use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** Recorded ED staffing for the shift that covers a given moment. */
class EdStaffingPlan
{
    private const ED_UNIT_ID = 1;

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
        [$shift, $date] = match (true) {
            $at->hour < 7 => ['night', $at->copy()->subDay()->toDateString()],
            $at->hour < 15 => ['day', $at->toDateString()],
            $at->hour < 19 => ['evening', $at->toDateString()],
            default => ['night', $at->toDateString()],
        };

        return $this->loaded["{$date}/{$shift}"] ??= DB::table('prod.staffing_plans')
            ->where('unit_id', self::ED_UNIT_ID)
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
