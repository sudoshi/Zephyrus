<?php

namespace App\Services\Operations;

use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Builds the simulated OR Room-Status board payload for resources/js/Pages/Operations/
 * RoomStatus.jsx, matching the exact shape of the inline `mockRooms` array that
 * page consumed (number/status/currentCase/nextCase/timeRemaining/turnoverTime),
 * computed from the seeded `prod` schema.
 *
 * Sources: prod.rooms, prod.or_cases, prod.or_logs, prod.providers, prod.services.
 *
 * Design notes:
 *  - Deterministic and safe on empty tables (returns an empty rooms list, never
 *    throws). Respects soft deletes (is_deleted = false) everywhere.
 *  - Timezone-safe anchoring: the app runs in UTC while the DB session is local,
 *    so Carbon::today() can disagree with the DB CURRENT_DATE the seeder uses.
 *    We therefore anchor the operative day on MAX(surgery_date) from or_cases —
 *    the most recent fully-seeded OR day — rather than the app's wall-clock date.
 *  - Simulated operative clock: PerioperativeClock, shared with Case Management
 *    so both boards classify a case the same way.
 *  - prod.case_staff and prod.case_safety_notes are not populated, so the only
 *    person named for a case is its recorded surgeon. Patient labels use the
 *    de-identified patient_id token (e.g. SIM4622), never a real name.
 */
class RoomStatusService
{
    /** Max gap (minutes) before the next case that still counts as "turnover". */
    private const TURNOVER_WINDOW_MIN = 45;

    public function __construct(
        private readonly PerioperativeBoardSource $source,
        private readonly PerioperativeClock $clock,
    ) {}

    /**
     * @return array{rooms:list<array<string,mixed>>,generatedAt:string,operatingDay:?string,source:array<string,mixed>}
     */
    public function build(): array
    {
        $now = Carbon::now();

        $anchorDate = DB::table('prod.or_cases')
            ->where('is_deleted', false)
            ->max('surgery_date');

        if ($anchorDate === null) {
            return $this->payload([], $now, null);
        }

        $day = Carbon::parse($anchorDate)->startOfDay();

        $rooms = DB::table('prod.rooms')
            ->where('is_deleted', false)
            ->where('active_status', true)
            ->where('type', 'OR')
            ->orderBy('room_id')
            ->get(['room_id', 'name']);

        if ($rooms->isEmpty()) {
            return $this->payload([], $now, $day->toDateString());
        }

        // LEFT JOIN: a case with no recorded room times is still on the day's
        // list and is replayed from its schedule (PerioperativeClock::replay).
        $cases = DB::table('prod.or_cases as c')
            ->leftJoin('prod.or_logs as l', function ($join) {
                $join->on('l.case_id', '=', 'c.case_id')->where('l.is_deleted', false);
            })
            ->join('prod.providers as p', 'p.provider_id', '=', 'c.primary_surgeon_id')
            ->join('prod.services as s', 's.service_id', '=', 'c.case_service_id')
            ->leftJoin('prod.case_statuses as cs', 'cs.status_id', '=', 'c.status_id')
            ->where('c.surgery_date', $anchorDate)
            ->where('c.is_deleted', false)
            // A cancelled case holds no room, whatever its schedule says.
            ->where(fn ($query) => $query->whereNull('cs.code')->orWhere('cs.code', '<>', PerioperativeClock::CANCELLED_STATUS_CODE))
            ->orderBy('c.room_id')
            ->orderBy('c.scheduled_start_time')
            ->get([
                'c.case_id',
                'c.room_id',
                'c.patient_id',
                'c.scheduled_start_time',
                'c.scheduled_duration',
                'p.name as surgeon',
                's.name as service',
                'l.or_in_time',
                'l.procedure_start_time',
                'l.procedure_end_time',
                'l.or_out_time',
                'l.primary_procedure',
            ]);

        $cases = $this->clock->replay($cases)
            ->sortBy([['room_id', 'asc'], ['or_in_time', 'asc']])
            ->values();
        $clock = $this->clock->forDay($now, $day, $cases);
        $byRoom = $cases->groupBy('room_id');

        $out = [];
        foreach ($rooms as $room) {
            /** @var Collection<int,object> $roomCases */
            $roomCases = ($byRoom[$room->room_id] ?? collect())->values();
            $out[] = $this->room($room, $roomCases, $clock);
        }

        return $this->payload($out, $now, $day->toDateString());
    }

    /**
     * @param  list<array<string,mixed>>  $rooms
     * @return array{rooms:list<array<string,mixed>>,generatedAt:string,operatingDay:?string,source:array<string,mixed>}
     */
    private function payload(array $rooms, Carbon $now, ?string $operatingDay): array
    {
        return [
            'rooms' => $rooms,
            'generatedAt' => $now->toIso8601String(),
            'operatingDay' => $operatingDay,
            'source' => $this->source->forOperatingDay($operatingDay),
        ];
    }

    /**
     * @param  Collection<int,object>  $roomCases
     * @return array<string,mixed>
     */
    private function room(object $room, Collection $roomCases, Carbon $clock): array
    {
        $base = [
            'number' => (int) $room->room_id,
            // P7: the human room label (e.g. "OR 4 — Cardiac"), not just the id.
            'suiteName' => $room->name !== null ? (string) $room->name : ('OR '.$room->room_id),
            'status' => 'available',
            'currentCase' => null,
            'nextCase' => null,
            'timeRemaining' => null,
            'turnoverTime' => null,
            'delayMin' => null,
        ];

        if ($roomCases->isEmpty()) {
            return $base;
        }

        $current = null;
        foreach ($roomCases as $c) {
            if ($this->clock->stateOf($c, $clock)['phase'] === PerioperativeClock::PHASE_PROCEDURE) {
                $current = $c;
                break;
            }
        }

        if ($current !== null) {
            return $this->withCurrentCase($base, $current, $clock, $this->nextCase($roomCases, $clock));
        }

        return $this->withoutCurrentCase($base, $roomCases, $clock);
    }

    /**
     * @param  array<string,mixed>  $base
     * @return array<string,mixed>
     */
    private function withCurrentCase(array $base, object $current, Carbon $clock, ?object $next): array
    {
        // A busy room still shows what follows, so a case running over can be
        // read against the one it will hold up.
        $base['nextCase'] = $next !== null ? [
            'startTime' => $this->fmt($next->scheduled_start_time),
            'procedure' => $this->procedureName($next),
        ] : null;

        $start = Carbon::parse($current->scheduled_start_time);
        $dur = (int) $current->scheduled_duration;
        $state = $this->clock->stateOf($current, $clock);
        $elapsed = $state['elapsed'];
        $remaining = max(0, $dur - $elapsed);
        $delayed = $state['delayed'];

        $base['status'] = $delayed ? 'delayed' : 'in_progress';
        $base['timeRemaining'] = $remaining;
        // P7: minutes past the scheduled duration, surfaced only when delayed.
        $base['delayMin'] = $delayed ? $state['overrun'] : null;
        $base['currentCase'] = [
            'patient' => (string) $current->patient_id,
            'procedure' => $this->procedureName($current),
            'provider' => (string) $current->surgeon,
            'startTime' => $this->fmt($current->scheduled_start_time),
            'expectedEndTime' => $start->copy()->addMinutes($dur)->format('H:i'),
            'expectedDuration' => $dur,
            'elapsed' => $elapsed,
            // Only the surgeon is recorded for a case (prod.case_staff is empty),
            // so no anaesthetist, nurse or equipment is named here.
            'staff' => [['name' => (string) $current->surgeon, 'role' => 'Surgeon']],
            'resources' => [],
            'notes' => '',
            'alerts' => [],
        ];

        return $base;
    }

    /**
     * Room is between cases: classify as turnover (a case just finished and the
     * next starts within the turnover window) or available, attaching the next
     * scheduled case when one exists.
     *
     * @param  array<string,mixed>  $base
     * @param  Collection<int,object>  $roomCases
     * @return array<string,mixed>
     */
    private function withoutCurrentCase(array $base, Collection $roomCases, Carbon $clock): array
    {
        $next = $this->nextCase($roomCases, $clock);

        $lastDone = null;
        foreach ($roomCases as $c) {
            if ($c->or_out_time !== null && Carbon::parse($c->or_out_time)->lessThanOrEqualTo($clock)) {
                $lastDone = $c;
            }
        }

        if ($next !== null) {
            $minsToNext = (int) round($clock->diffInMinutes(Carbon::parse($next->or_in_time), false));
            if ($lastDone !== null && $minsToNext > 0 && $minsToNext <= self::TURNOVER_WINDOW_MIN) {
                $base['status'] = 'turnover';
                $base['turnoverTime'] = $minsToNext;
            }
            $base['nextCase'] = [
                'startTime' => $this->fmt($next->scheduled_start_time),
                'procedure' => $this->procedureName($next),
            ];
        }

        return $base;
    }

    /**
     * The first case in the room that has not entered it yet.
     *
     * @param  Collection<int,object>  $roomCases
     */
    private function nextCase(Collection $roomCases, Carbon $clock): ?object
    {
        foreach ($roomCases as $c) {
            if ($c->or_in_time !== null && Carbon::parse($c->or_in_time)->greaterThan($clock)) {
                return $c;
            }
        }

        return null;
    }

    /** The recorded procedure name; a case not yet logged has none. */
    private function procedureName(object $case): string
    {
        $name = trim((string) ($case->primary_procedure ?? ''));

        return $name !== '' ? $name : 'Procedure not recorded';
    }

    private function fmt(?string $ts): ?string
    {
        return $ts !== null ? Carbon::parse($ts)->format('H:i') : null;
    }
}
