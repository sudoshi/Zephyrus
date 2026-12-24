<?php

namespace App\Services\Operations;

use App\Support\Operations\SourceFreshness;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Describes where the Room Status and Case Management boards get their rows.
 *
 * Both boards replay the latest seeded operating day against a simulated clock,
 * so `synthetic` is true by construction and not inferred from the rows. A live
 * OR feed needs its own location ids and observed times before this can change.
 */
class PerioperativeBoardSource
{
    private const EXPECTED_CADENCE_MINUTES = 15;

    private const STALE_AFTER_MINUTES = 60;

    /** @return array<string, mixed> */
    public function forOperatingDay(?string $operatingDay): array
    {
        return SourceFreshness::make(
            key: 'prod.or_cases',
            label: 'Operating room record',
            lastObservedAt: $operatingDay === null ? null : $this->lastRecordedAt($operatingDay),
            expectedCadenceMinutes: self::EXPECTED_CADENCE_MINUTES,
            staleAfterMinutes: self::STALE_AFTER_MINUTES,
            synthetic: true,
        );
    }

    /** When the source last wrote a row for the day, not when the page was built. */
    private function lastRecordedAt(string $operatingDay): ?Carbon
    {
        $latest = DB::table('prod.or_cases as c')
            ->leftJoin('prod.or_logs as l', function ($join): void {
                $join->on('l.case_id', '=', 'c.case_id')->where('l.is_deleted', false);
            })
            ->where('c.surgery_date', $operatingDay)
            ->where('c.is_deleted', false)
            ->selectRaw('GREATEST(MAX(c.updated_at), MAX(l.updated_at)) AS recorded_at')
            ->value('recorded_at');

        return $latest === null ? null : Carbon::parse($latest);
    }
}
