<?php

namespace App\Services\Operations;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the Block Schedule page payload from the live `prod` schema, matching
 * the exact shape consumed by resources/js/Pages/Operations/BlockSchedule.tsx.
 *
 * Sources: prod.block_templates, prod.block_utilization, prod.rooms,
 * prod.services, prod.providers.
 *
 * Output shape:
 *   [
 *     'metrics' => [
 *       'totalBlocks' => int, 'recordedBlocks' => int, 'utilization' => ?float,
 *       'utilizationChange' => ?float, 'below70' => ?int, 'atLeast90' => ?int,
 *     ],
 *     'calendar' => [
 *       'rangeLabel' => string,
 *       'days' => list<['date' => string, 'label' => string, 'weekday' => string]>,
 *       'rows' => list<[
 *         'room' => string,
 *         'cells' => list<[
 *           'date' => string, 'hasBlock' => bool, 'service' => ?string,
 *           'surgeon' => ?string, 'timeRange' => ?string, 'utilization' => ?int,
 *           'casesScheduled' => ?int, 'casesPerformed' => ?int,
 *           'statusTier' => ?string, 'statusLabel' => ?string, 'upcoming' => bool,
 *         ]>,
 *       ]>,
 *     ],
 *   ]
 *
 * Design notes:
 *  - Safe on empty tables: a figure nobody recorded is null, never zero.
 *  - Respects soft deletes (is_deleted = false) on every table.
 *  - The utilization change compares the later half of the block dates with the
 *    earlier half.
 *  - No table records block releases or requests for block time, so the page
 *    reports how many blocks sit in the lowest and highest utilization bands.
 *  - Status tiers ration color (success/info/warning) by utilization and pair
 *    with a label so status is never conveyed by color alone.
 */
class BlockScheduleService
{
    private const LOW_BAND = 70.0;

    private const HIGH_BAND = 90.0;

    /** @return array<string,mixed> */
    public function build(): array
    {
        $window = $this->dataWindow();

        return [
            'metrics' => $this->metrics($window['split']),
            'calendar' => $this->calendar($window),
        ];
    }

    // -----------------------------------------------------------------------
    // Working window — anchor on the block_templates date span. Dates after the
    // split are the later half; the split date and before are the earlier half.
    // -----------------------------------------------------------------------

    /** @return array{min:?string,max:?string,split:?string,hasData:bool} */
    private function dataWindow(): array
    {
        $bounds = DB::table('prod.block_templates')
            ->where('is_deleted', false)
            ->selectRaw('MIN(block_date) AS min_d, MAX(block_date) AS max_d')
            ->first();

        $min = $bounds?->min_d ? Carbon::parse($bounds->min_d)->startOfDay() : null;
        $max = $bounds?->max_d ? Carbon::parse($bounds->max_d)->startOfDay() : null;

        if ($min === null || $max === null) {
            return ['min' => null, 'max' => null, 'split' => null, 'hasData' => false];
        }

        $spanDays = max(1, $min->diffInDays($max) + 1);
        $split = $max->copy()->subDays((int) floor($spanDays / 2))->startOfDay();

        return [
            'min' => $min->toDateString(),
            'max' => $max->toDateString(),
            'split' => $split->toDateString(),
            'hasData' => true,
        ];
    }

    // -----------------------------------------------------------------------
    // Metric cards
    // -----------------------------------------------------------------------

    /** @return array{totalBlocks:int,recordedBlocks:int,utilization:float|null,utilizationChange:float|null,below70:int|null,atLeast90:int|null} */
    private function metrics(?string $split): array
    {
        $row = DB::selectOne(
            'SELECT COUNT(*) AS total_blocks,
                    COUNT(bu.utilization_percentage) AS recorded,
                    AVG(bu.utilization_percentage) AS util,
                    AVG(bu.utilization_percentage) FILTER (WHERE bt.block_date > ?::date) AS util_later,
                    AVG(bu.utilization_percentage) FILTER (WHERE bt.block_date <= ?::date) AS util_earlier,
                    COUNT(*) FILTER (WHERE bu.utilization_percentage < ?::numeric) AS below_70,
                    COUNT(*) FILTER (WHERE bu.utilization_percentage >= ?::numeric) AS at_least_90
             FROM prod.block_templates bt
             LEFT JOIN prod.block_utilization bu
                    ON bu.block_id = bt.block_id
                   AND bu.date = bt.block_date
                   AND bu.is_deleted = false
             WHERE bt.is_deleted = false',
            [$split, $split, self::LOW_BAND, self::HIGH_BAND]
        );

        $recorded = (int) $row->recorded;

        return [
            'totalBlocks' => (int) $row->total_blocks,
            'recordedBlocks' => $recorded,
            'utilization' => $recorded > 0 ? round((float) $row->util, 1) : null,
            'utilizationChange' => $row->util_later !== null && $row->util_earlier !== null
                ? round((float) $row->util_later - (float) $row->util_earlier, 1)
                : null,
            'below70' => $recorded > 0 ? (int) $row->below_70 : null,
            'atLeast90' => $recorded > 0 ? (int) $row->at_least_90 : null,
        ];
    }

    // -----------------------------------------------------------------------
    // Calendar grid — rooms (rows) x dates (columns)
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $w
     * @return array{rangeLabel:string,days:list<array<string,string>>,rows:list<array<string,mixed>>}
     */
    private function calendar(array $w): array
    {
        if (! $w['hasData']) {
            return ['rangeLabel' => '', 'days' => [], 'rows' => []];
        }

        $blocks = DB::select(
            'SELECT bt.block_date AS d,
                    r.name AS room,
                    s.name AS service,
                    p.name AS surgeon,
                    to_char(bt.start_time, \'HH24:MI\') AS start_t,
                    to_char(bt.end_time, \'HH24:MI\') AS end_t,
                    bu.utilization_percentage AS util,
                    bu.cases_scheduled AS cases_sched,
                    bu.cases_performed AS cases_perf
             FROM prod.block_templates bt
             JOIN prod.rooms r ON r.room_id = bt.room_id AND r.is_deleted = false
             JOIN prod.services s ON s.service_id = bt.service_id AND s.is_deleted = false
             LEFT JOIN prod.providers p ON p.provider_id = bt.surgeon_id AND p.is_deleted = false
             LEFT JOIN prod.block_utilization bu
                    ON bu.block_id = bt.block_id
                   AND bu.date = bt.block_date
                   AND bu.is_deleted = false
             WHERE bt.is_deleted = false
             ORDER BY bt.block_date ASC, r.name ASC',
            []
        );

        // Collect the distinct ordered set of dates and rooms.
        $dayMap = [];   // date string => true
        $roomMap = [];  // room name => true
        $byCell = [];   // "room|date" => block payload
        $today = Carbon::today()->toDateString();
        foreach ($blocks as $b) {
            $date = Carbon::parse($b->d)->toDateString();
            $dayMap[$date] = true;
            $roomMap[(string) $b->room] = true;

            $util = $b->util !== null ? (int) round((float) $b->util) : null;
            [$tier, $tierLabel] = $this->statusTier($util);

            $byCell[$b->room.'|'.$date] = [
                'date' => $date,
                'hasBlock' => true,
                'service' => (string) $b->service,
                'surgeon' => $b->surgeon !== null ? (string) $b->surgeon : null,
                'timeRange' => $b->start_t.'–'.$b->end_t,
                'utilization' => $util,
                'casesScheduled' => $b->cases_sched !== null ? (int) $b->cases_sched : null,
                'casesPerformed' => $b->cases_perf !== null ? (int) $b->cases_perf : null,
                'statusTier' => $tier,
                'statusLabel' => $tierLabel,
                // A block that has not happened yet cannot have utilization;
                // the page says so instead of calling it unrecorded.
                'upcoming' => $date > $today,
            ];
        }

        $dates = array_keys($dayMap);
        sort($dates);
        $rooms = array_keys($roomMap);
        sort($rooms);

        $days = array_map(
            static function (string $date): array {
                $c = Carbon::parse($date);

                return [
                    'date' => $date,
                    'label' => $c->format('M j'),
                    'weekday' => $c->format('D'),
                ];
            },
            $dates
        );

        $rows = [];
        foreach ($rooms as $room) {
            $cells = [];
            foreach ($dates as $date) {
                $cells[] = $byCell[$room.'|'.$date] ?? [
                    'date' => $date,
                    'hasBlock' => false,
                    'service' => null,
                    'surgeon' => null,
                    'timeRange' => null,
                    'utilization' => null,
                    'casesScheduled' => null,
                    'casesPerformed' => null,
                    'statusTier' => null,
                    'statusLabel' => null,
                    'upcoming' => false,
                ];
            }
            $rows[] = ['room' => $room, 'cells' => $cells];
        }

        $rangeLabel = '';
        if ($dates !== []) {
            $first = Carbon::parse($dates[0]);
            $last = Carbon::parse($dates[count($dates) - 1]);
            $rangeLabel = $first->isSameDay($last)
                ? $first->format('M j, Y')
                : $first->format('M j').' – '.$last->format('M j, Y');
        }

        return ['rangeLabel' => $rangeLabel, 'days' => $days, 'rows' => $rows];
    }

    /**
     * Ration a status tier (+ paired label) by block utilization. Color is
     * always accompanied by a label so status is never color-alone.
     *
     * @return array{0:?string,1:?string} [tier, label]
     */
    private function statusTier(?int $util): array
    {
        if ($util === null) {
            return [null, null];
        }
        if ($util >= 85) {
            return ['success', 'Optimal'];
        }
        if ($util >= self::LOW_BAND) {
            return ['info', 'On track'];
        }

        return ['warning', 'Underutilized'];
    }
}
