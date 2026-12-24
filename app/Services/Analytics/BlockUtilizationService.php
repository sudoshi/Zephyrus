<?php

namespace App\Services\Analytics;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the Block Utilization analytics payload from the live `prod` schema,
 * matching the exact shape of the `mockBlockUtilization` object in
 * resources/js/mock-data/block-utilization.js consumed by the seven
 * BlockUtilization Views (Service / Trend / DayOfWeek / Location / Block /
 * Details / NonPrime).
 *
 * Sources: prod.block_utilization (the authoritative block metrics —
 * utilization_percentage, prime_time_percentage, non_prime_time_percentage,
 * cases_scheduled/performed), prod.block_templates (per-block title), and
 * prod.or_cases (the ~6mo case history for weekend / after-hours counts).
 * prod.services, prod.locations supply names.
 *
 * Design notes:
 *  - Safe on empty tables: a figure nobody recorded is null, never zero.
 *  - block_utilization is the single source of truth for utilization figures.
 *    "total block utilization" = utilization_percentage; "in-block
 *    utilization" = the prime-time-weighted portion
 *    (utilization_percentage * prime_time_percentage / 100), which is always
 *    < total and is fully derived from real columns.
 *  - The seeded block_utilization window is recent and short; the trend /
 *    day-of-week series are aggregated across whatever block_utilization rows
 *    exist (by date and by ISO day-of-week respectively). Weekend / after-hours
 *    case counts use the broader prod.or_cases history.
 *  - Trend strings ("+3.2 pts") compare the later half of the recorded dates
 *    with the earlier half; null when either half has no rows.
 *  - All queries respect soft deletes (is_deleted = false).
 */
class BlockUtilizationService
{
    /** Build the full payload. @return array<string,mixed> */
    public function build(): array
    {
        $span = $this->dateSpan();

        $byService = $this->byServiceMetrics($span);
        $overall = $this->overallMetrics($span);

        return [
            'sites' => $this->sites($span),
            'overallMetrics' => [
                'inBlockUtilization' => $overall['inBlock'],
                'totalBlockUtilization' => $overall['total'],
                'nonPrimePercentage' => $overall['nonPrime'],
            ],
            'serviceData' => $this->serviceData($byService),
            'trendData' => $this->trendData($span),
            'dayOfWeekData' => $this->dayOfWeekData(),
            'nonPrimeTimeTrendData' => $this->nonPrimeTrendData($span),
            'serviceNonPrime' => $this->serviceNonPrime($byService, $span),
            'blockData' => $this->blockData(),
            'locationData' => $this->locationData($span),
            'nonPrimeData' => $this->nonPrimeData($span),
        ];
    }

    // -----------------------------------------------------------------------
    // Date span over the block_utilization data (recent vs earlier halves)
    // -----------------------------------------------------------------------

    /** @return array{min:?string,max:?string,split:?string,hasData:bool} */
    private function dateSpan(): array
    {
        $bounds = DB::table('prod.block_utilization')
            ->where('is_deleted', false)
            ->selectRaw('MIN(date) AS min_d, MAX(date) AS max_d')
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
    // Per-service block metrics (the spine of most views)
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return list<array{service:string,inBlock:float,total:float,nonPrime:float,prime:float,sched:int,perf:int}>
     */
    private function byServiceMetrics(array $span): array
    {
        if (! $span['hasData']) {
            return [];
        }

        $rows = DB::select(
            'SELECT s.name AS service,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(bu.utilization_percentage), 1) AS total,
                    ROUND(AVG(bu.non_prime_time_percentage), 1) AS non_prime,
                    ROUND(AVG(bu.prime_time_percentage), 1) AS prime,
                    SUM(bu.cases_scheduled) AS sched,
                    SUM(bu.cases_performed) AS perf
             FROM prod.block_utilization bu
             JOIN prod.services s ON s.service_id = bu.service_id
             WHERE bu.is_deleted = false
             GROUP BY s.name
             ORDER BY total DESC',
            []
        );

        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'service' => (string) $r->service,
                'inBlock' => (float) $r->in_block,
                'total' => (float) $r->total,
                'nonPrime' => (float) $r->non_prime,
                'prime' => (float) $r->prime,
                'sched' => (int) $r->sched,
                'perf' => (int) $r->perf,
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // Overall
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return array{inBlock:float|null,total:float|null,nonPrime:float|null}
     */
    private function overallMetrics(array $span): array
    {
        if (! $span['hasData']) {
            return ['inBlock' => null, 'total' => null, 'nonPrime' => null];
        }

        $row = DB::selectOne(
            'SELECT ROUND(AVG(utilization_percentage * prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(utilization_percentage), 1) AS total,
                    ROUND(AVG(non_prime_time_percentage), 1) AS non_prime
             FROM prod.block_utilization
             WHERE is_deleted = false',
            []
        );

        return [
            'inBlock' => (float) $row->in_block,
            'total' => (float) $row->total,
            'nonPrime' => (float) $row->non_prime,
        ];
    }

    // -----------------------------------------------------------------------
    // sites — keyed by location name
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return array<string,array<string,mixed>>
     */
    private function sites(array $span): array
    {
        if (! $span['hasData']) {
            return [];
        }

        // Per-location aggregate + the by-service rows scoped to that location.
        $locRows = DB::select(
            'SELECT l.name AS location,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(bu.utilization_percentage), 1) AS total,
                    ROUND(AVG(bu.non_prime_time_percentage), 1) AS non_prime
             FROM prod.block_utilization bu
             JOIN prod.locations l ON l.location_id = bu.location_id
             WHERE bu.is_deleted = false
             GROUP BY l.name
             ORDER BY l.name',
            []
        );

        $svcByLoc = DB::select(
            'SELECT l.name AS location, s.name AS service,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(bu.utilization_percentage), 1) AS total,
                    ROUND(AVG(bu.non_prime_time_percentage), 1) AS non_prime
             FROM prod.block_utilization bu
             JOIN prod.locations l ON l.location_id = bu.location_id
             JOIN prod.services s ON s.service_id = bu.service_id
             WHERE bu.is_deleted = false
             GROUP BY l.name, s.name
             ORDER BY total DESC',
            []
        );

        $servicesGrouped = [];
        foreach ($svcByLoc as $r) {
            $servicesGrouped[(string) $r->location][] = [
                'service_name' => (string) $r->service,
                'in_block_utilization' => (float) $r->in_block,
                'total_block_utilization' => (float) $r->total,
                'non_prime_percentage' => (float) $r->non_prime,
            ];
        }

        $sites = [];
        foreach ($locRows as $r) {
            $name = (string) $r->location;
            $sites[$name] = [
                'metrics' => [
                    'inBlockUtilization' => $this->pct((float) $r->in_block),
                    'totalBlockUtilization' => $this->pct((float) $r->total),
                    'nonPrimePercentage' => $this->pct((float) $r->non_prime),
                ],
                'services' => $servicesGrouped[$name] ?? [],
            ];
        }

        return $sites;
    }

    // -----------------------------------------------------------------------
    // serviceData — chart-friendly list
    // -----------------------------------------------------------------------

    /**
     * @param  list<array<string,mixed>>  $byService
     * @return list<array<string,mixed>>
     */
    private function serviceData(array $byService): array
    {
        $siteNames = $this->locationNamesByService();

        $out = [];
        foreach ($byService as $s) {
            $out[] = [
                'name' => $s['service'],
                'metrics' => [
                    'inBlockUtilization' => $s['inBlock'],
                    'totalBlockUtilization' => $s['total'],
                    'nonPrimePercentage' => $s['nonPrime'],
                ],
                'sites' => $siteNames[$s['service']] ?? [],
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // trendData — in-block + total series, one point per block_utilization date
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return array{inBlock:list<array{x:string,y:float}>,total:list<array{x:string,y:float}>}
     */
    private function trendData(array $span): array
    {
        if (! $span['hasData']) {
            return ['inBlock' => [], 'total' => []];
        }

        $rows = DB::select(
            'SELECT bu.date AS d,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(bu.utilization_percentage), 1) AS total
             FROM prod.block_utilization bu
             WHERE bu.is_deleted = false
             GROUP BY bu.date
             ORDER BY bu.date',
            []
        );

        $inBlock = [];
        $total = [];
        foreach ($rows as $r) {
            $x = Carbon::parse($r->d)->toDateString();
            $inBlock[] = ['x' => $x, 'y' => (float) $r->in_block];
            $total[] = ['x' => $x, 'y' => (float) $r->total];
        }

        return ['inBlock' => $inBlock, 'total' => $total];
    }

    // -----------------------------------------------------------------------
    // dayOfWeekData — avg utilization per ISO weekday (Mon–Fri labels)
    // -----------------------------------------------------------------------

    /** @return list<array{name:string,utilization:float}> */
    private function dayOfWeekData(): array
    {
        $rows = DB::select(
            'SELECT EXTRACT(ISODOW FROM date)::int AS dow,
                    ROUND(AVG(utilization_percentage), 1) AS util
             FROM prod.block_utilization
             WHERE is_deleted = false
             GROUP BY 1
             ORDER BY 1',
            []
        );

        $labels = [
            1 => 'Monday',
            2 => 'Tuesday',
            3 => 'Wednesday',
            4 => 'Thursday',
            5 => 'Friday',
            6 => 'Saturday',
            7 => 'Sunday',
        ];

        $out = [];
        foreach ($rows as $r) {
            $dow = (int) $r->dow;
            $out[] = [
                'name' => $labels[$dow] ?? 'Day '.$dow,
                'utilization' => (float) $r->util,
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // nonPrimeTimeTrendData — one point per date
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return list<array{x:string,y:float}>
     */
    private function nonPrimeTrendData(array $span): array
    {
        if (! $span['hasData']) {
            return [];
        }

        $rows = DB::select(
            'SELECT date AS d, ROUND(AVG(non_prime_time_percentage), 1) AS np
             FROM prod.block_utilization
             WHERE is_deleted = false
             GROUP BY date
             ORDER BY date',
            []
        );

        $out = [];
        foreach ($rows as $r) {
            $out[] = ['x' => Carbon::parse($r->d)->toDateString(), 'y' => (float) $r->np];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // serviceNonPrime — keyed by service name
    // -----------------------------------------------------------------------

    /**
     * @param  list<array<string,mixed>>  $byService
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return array<string,array{nonPrime:float,prime:float,trend:string|null,status:string|null}>
     */
    private function serviceNonPrime(array $byService, array $span): array
    {
        // Recent-vs-earlier non-prime per service for the trend direction.
        $recent = $this->serviceNonPrimeByHalf($span['split'], true);
        $earlier = $this->serviceNonPrimeByHalf($span['split'], false);

        $out = [];
        foreach ($byService as $s) {
            $name = $s['service'];
            $delta = isset($recent[$name], $earlier[$name]) ? round($recent[$name] - $earlier[$name], 1) : null;
            $out[$name] = [
                'nonPrime' => $s['nonPrime'],
                'prime' => round(100.0 - $s['nonPrime'], 1),
                // Lower non-prime is better: a drop ("-") is Improving.
                'trend' => $this->signedPoints($delta),
                'status' => match (true) {
                    $delta === null => null,
                    $delta < 0 => 'Improving',
                    $delta > 0 => 'Declining',
                    default => 'Unchanged',
                },
            ];
        }

        return $out;
    }

    /** @return array<string,float> */
    private function serviceNonPrimeByHalf(?string $split, bool $later): array
    {
        if ($split === null) {
            return [];
        }

        $rows = DB::select(
            'SELECT s.name AS service, ROUND(AVG(bu.non_prime_time_percentage), 1) AS np
             FROM prod.block_utilization bu
             JOIN prod.services s ON s.service_id = bu.service_id
             WHERE bu.is_deleted = false
               AND (bu.date > ?) = ?
             GROUP BY s.name',
            [$split, $later]
        );

        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r->service] = (float) $r->np;
        }

        return $map;
    }

    // -----------------------------------------------------------------------
    // blockData — one block group per service and location
    // -----------------------------------------------------------------------

    /** @return list<array{name:string,specialty:string,location:string,utilization:float,below70:bool,sites:list<string>}> */
    private function blockData(): array
    {
        $rows = DB::select(
            'SELECT s.name AS specialty,
                    l.name AS location,
                    ROUND(AVG(bu.utilization_percentage), 1) AS util
             FROM prod.block_utilization bu
             JOIN prod.services s ON s.service_id = bu.service_id
             JOIN prod.locations l ON l.location_id = bu.location_id
             WHERE bu.is_deleted = false
             GROUP BY s.name, l.name
             ORDER BY util DESC',
            []
        );

        $out = [];
        foreach ($rows as $r) {
            $util = (float) $r->util;
            $location = (string) $r->location;
            $out[] = [
                'name' => $r->specialty.' Block',
                'specialty' => (string) $r->specialty,
                'location' => $location,
                'utilization' => $util,
                'below70' => $util < 70.0,
                'sites' => [$location],
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // locationData — per-location detail rows
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return list<array<string,mixed>>
     */
    private function locationData(array $span): array
    {
        $rows = DB::select(
            'SELECT l.name AS location,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block,
                    ROUND(AVG(bu.utilization_percentage), 1) AS total,
                    ROUND(AVG(bu.non_prime_time_percentage), 1) AS non_prime
             FROM prod.block_utilization bu
             JOIN prod.locations l ON l.location_id = bu.location_id
             WHERE bu.is_deleted = false
             GROUP BY l.name
             ORDER BY l.name',
            []
        );

        $svcByLoc = DB::select(
            'SELECT l.name AS location, s.name AS service,
                    ROUND(AVG(bu.utilization_percentage * bu.prime_time_percentage / 100.0), 1) AS in_block
             FROM prod.block_utilization bu
             JOIN prod.locations l ON l.location_id = bu.location_id
             JOIN prod.services s ON s.service_id = bu.service_id
             WHERE bu.is_deleted = false
             GROUP BY l.name, s.name
             ORDER BY in_block DESC',
            []
        );

        $servicesGrouped = [];
        $specialtiesGrouped = [];
        foreach ($svcByLoc as $r) {
            $loc = (string) $r->location;
            $servicesGrouped[$loc][] = [
                'service_name' => (string) $r->service,
                'in_block_utilization' => (float) $r->in_block,
            ];
            $specialtiesGrouped[$loc][] = (string) $r->service;
        }

        $out = [];
        foreach ($rows as $r) {
            $name = (string) $r->location;
            $out[] = [
                'name' => $name,
                'hospital' => $name,
                'utilization' => (float) $r->in_block,
                'totalBlockUtilization' => (float) $r->total,
                'nonPrimePercentage' => (float) $r->non_prime,
                'utilizationTrend' => $this->signedPoints($this->locationTrend($name, $span['split'])),
                'specialties' => array_values(array_unique($specialtiesGrouped[$name] ?? [])),
                'services' => $servicesGrouped[$name] ?? [],
            ];
        }

        return $out;
    }

    /** Change in average utilization, later half minus earlier half; null unless both were recorded. */
    private function locationTrend(string $location, ?string $split): ?float
    {
        if ($split === null) {
            return null;
        }

        $row = DB::selectOne(
            'SELECT AVG(bu.utilization_percentage) FILTER (WHERE bu.date > ?) AS later,
                    AVG(bu.utilization_percentage) FILTER (WHERE bu.date <= ?) AS earlier
             FROM prod.block_utilization bu
             JOIN prod.locations l ON l.location_id = bu.location_id
             WHERE bu.is_deleted = false
               AND l.name = ?',
            [$split, $split, $location]
        );

        return $row->later === null || $row->earlier === null
            ? null
            : round((float) $row->later - (float) $row->earlier, 1);
    }

    // -----------------------------------------------------------------------
    // nonPrimeData — weekend / after-hours counts (broad case history) + trend
    // -----------------------------------------------------------------------

    /**
     * @param  array{min:?string,max:?string,split:?string,hasData:bool}  $span
     * @return array{weekendCases:int|null,afterHoursCases:int|null,trend:list<array{x:string,y:float}>}
     */
    private function nonPrimeData(array $span): array
    {
        $row = DB::selectOne(
            "SELECT SUM(CASE WHEN EXTRACT(ISODOW FROM surgery_date) IN (6, 7) THEN 1 ELSE 0 END) AS weekend,
                    SUM(CASE WHEN scheduled_start_time::time < TIME '07:00' OR scheduled_start_time::time >= TIME '17:00' THEN 1 ELSE 0 END) AS after_hours
             FROM prod.or_cases
             WHERE is_deleted = false",
            []
        );

        return [
            // SUM is null when no case exists at all, which is not "zero weekend cases".
            'weekendCases' => $row->weekend !== null ? (int) $row->weekend : null,
            'afterHoursCases' => $row->after_hours !== null ? (int) $row->after_hours : null,
            'trend' => $this->nonPrimeTrendData($span),
        ];
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    /** @return array<string,list<string>> locations where each service has block rows */
    private function locationNamesByService(): array
    {
        $rows = DB::select(
            'SELECT DISTINCT s.name AS service, l.name AS location
             FROM prod.block_utilization bu
             JOIN prod.services s ON s.service_id = bu.service_id
             JOIN prod.locations l ON l.location_id = bu.location_id
             WHERE bu.is_deleted = false
             ORDER BY s.name, l.name'
        );

        $names = [];
        foreach ($rows as $r) {
            $names[(string) $r->service][] = (string) $r->location;
        }

        return $names;
    }

    /** Format a numeric percent as a "67.8%" string. */
    private function pct(float $value): string
    {
        return number_format($value, 1).'%';
    }

    /** Format a change between two percentages as "+3.2 pts". */
    private function signedPoints(?float $value): ?string
    {
        if ($value === null) {
            return null;
        }

        return ($value > 0 ? '+' : '').number_format($value, 1).' pts';
    }
}
