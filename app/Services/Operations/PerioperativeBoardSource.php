<?php

namespace App\Services\Operations;

use App\Services\Demo\FacilityTime;
use App\Support\Operations\SourceFreshness;
use Carbon\CarbonInterface;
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
    public const IDLE_REPLAY_TIME = '10:30';

    private const EXPECTED_CADENCE_MINUTES = 15;

    private const STALE_AFTER_MINUTES = 60;

    public function operatingDay(?CarbonInterface $at = null): ?string
    {
        $cases = DB::table('prod.or_cases')->where('is_deleted', false);

        $today = $this->localTime($at)->toDateString();

        return (clone $cases)->whereDate('surgery_date', '<=', $today)->max('surgery_date')
            ?? $cases->min('surgery_date');
    }

    /** Project the instant into the same wall time as the synthetic OR entries. */
    public function localTime(?CarbonInterface $at = null): Carbon
    {
        return Carbon::parse($at)->setTimezone(FacilityTime::zone());
    }

    /** @return array<string, mixed> */
    public function forOperatingDay(?string $operatingDay, ?Carbon $replay = null): array
    {
        return SourceFreshness::make(
            key: 'prod.or_cases',
            label: $replay ? 'Operating room replay · '.$replay->format('Y-m-d H:i').' '.FacilityTime::zone() : 'Operating room record',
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
