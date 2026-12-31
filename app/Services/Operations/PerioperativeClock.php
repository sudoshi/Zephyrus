<?php

namespace App\Services\Operations;

use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * The one "now" and the one case-state rule for the perioperative boards.
 *
 * Room Status and Case Management describe the same operating day, so they
 * must read the same clock and classify a case the same way. Before this class
 * each derived its own state and the two pages disagreed on rooms in use.
 *
 * The clock is simulated: the seeded operating day is replayed against the
 * real time of day, and clamped to a mid-morning moment outside operating
 * hours so the boards are never empty. Both pages label it as a simulation.
 *
 * Room times are recorded only up to the moment the seeded day was generated.
 * A case with no recorded room entry is therefore replayed from its schedule
 * (see replay()); without that, the hours before the day's first recorded
 * case showed every room idle.
 */
final class PerioperativeClock
{
    public const PHASE_PREOP = 'Pre-Op';

    public const PHASE_PROCEDURE = 'Procedure';

    public const PHASE_RECOVERY = 'Recovery';

    /**
     * Status code of an explicitly cancelled case. A cancelled case is not on
     * the day's boards: it is never in a room and is never replayed from its
     * schedule. Only the recorded status counts; missing room times do not
     * make a case cancelled.
     */
    public const CANCELLED_STATUS_CODE = 'CANC';

    /** Off-hours fallback clock (mid-operative snapshot) on the operating day. */
    private const CLAMP_HOUR = 10;

    private const CLAMP_MINUTE = 30;

    /** Elapsed/scheduled ratio beyond which a case in the room reads as delayed. */
    private const DELAY_RATIO = 1.15;

    /**
     * Give every case the room times to replay: the recorded ones where they
     * exist, otherwise the scheduled start and scheduled duration. Apply this
     * once, right after loading the day's cases, before forDay() or stateOf().
     *
     * @param  iterable<int,object>  $cases  rows with or_in_time, or_out_time,
     *                                       procedure_start_time, scheduled_start_time, scheduled_duration
     * @return Collection<int,object>
     */
    public function replay(iterable $cases): Collection
    {
        return collect($cases)->map(function (object $case): object {
            if (($case->or_in_time ?? null) !== null) {
                return $case;
            }

            $start = $case->scheduled_start_time ?? null;
            $duration = (int) ($case->scheduled_duration ?? 0);
            if ($start === null || $duration <= 0) {
                return $case;
            }

            $replayed = clone $case;
            $in = Carbon::parse($start);
            $replayed->or_in_time = $in->toDateTimeString();
            $replayed->or_out_time = $in->copy()->addMinutes($duration)->toDateTimeString();
            $replayed->procedure_start_time = $in->toDateTimeString();

            return $replayed;
        })->values();
    }

    /**
     * Project the real time of day onto the operating day, clamped into the
     * span the day's cases cover.
     *
     * @param  Collection<int,object>  $cases  rows with or_in_time and or_out_time
     */
    public function forDay(Carbon $now, Carbon $day, Collection $cases): Carbon
    {
        $clock = $day->copy()->setTime(
            (int) $now->format('G'),
            (int) $now->format('i'),
            (int) $now->format('s')
        );

        $ins = $cases->pluck('or_in_time')->filter()->map(fn ($t) => Carbon::parse($t));
        $outs = $cases->pluck('or_out_time')->filter()->map(fn ($t) => Carbon::parse($t));

        $spanStart = $ins->min();
        $spanEnd = $outs->max();

        if ($spanStart === null || $spanEnd === null) {
            return $clock;
        }

        // Keep at least one live case before the day fully winds down.
        $busyEnd = $spanEnd->copy()->subMinutes(30);
        if ($busyEnd->lessThanOrEqualTo($spanStart)) {
            $busyEnd = $spanEnd->copy();
        }

        if ($clock->lessThan($spanStart) || $clock->greaterThan($busyEnd)) {
            return $day->copy()->setTime(self::CLAMP_HOUR, self::CLAMP_MINUTE);
        }

        return $clock;
    }

    /**
     * Where a case stands at the clock, from its recorded room times.
     *
     * A case with no recorded room entry is still Pre-Op; a case in the room is
     * delayed once it has run more than 15% past its scheduled duration.
     *
     * @param  object  $case  or_in_time, or_out_time, procedure_start_time, scheduled_duration
     * @return array{phase:string,delayed:bool,elapsed:int,overrun:int,progress:int}
     */
    public function stateOf(object $case, Carbon $clock): array
    {
        $in = ($case->or_in_time ?? null) !== null ? Carbon::parse($case->or_in_time) : null;
        $out = ($case->or_out_time ?? null) !== null ? Carbon::parse($case->or_out_time) : null;

        if ($in === null || $clock->lessThan($in)) {
            return ['phase' => self::PHASE_PREOP, 'delayed' => false, 'elapsed' => 0, 'overrun' => 0, 'progress' => 0];
        }

        if ($out !== null && $clock->greaterThan($out)) {
            return ['phase' => self::PHASE_RECOVERY, 'delayed' => false, 'elapsed' => 0, 'overrun' => 0, 'progress' => 100];
        }

        $duration = (int) ($case->scheduled_duration ?? 0);
        $procedureStart = ($case->procedure_start_time ?? null) !== null
            ? Carbon::parse($case->procedure_start_time)
            : $in;
        $elapsed = max(0, (int) round($procedureStart->diffInMinutes($clock, false)));
        $delayed = $duration > 0 && $elapsed > $duration * self::DELAY_RATIO;

        return [
            'phase' => self::PHASE_PROCEDURE,
            'delayed' => $delayed,
            'elapsed' => $elapsed,
            'overrun' => $delayed ? max(0, $elapsed - $duration) : 0,
            'progress' => $duration > 0 ? min(99, (int) round($elapsed / $duration * 100)) : 0,
        ];
    }
}
