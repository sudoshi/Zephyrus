<?php

namespace App\Services\Analytics;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the OR Utilization analytics payload from the live `prod` schema for
 * ORUtilizationDashboard and its Overview / Trends / Room / Specialty /
 * Opportunity views. Percentages are 0-100. A figure nobody recorded is null.
 *
 * Payload shape:
 *   locations:       map<locationKey, {id,hospitalId,hospitalName,name,fullName,
 *                        utilization,primeTimeUtilization,nonPrimeTimeUtilization,
 *                        totalCases,averageCaseDuration,averageTurnoverTime,
 *                        casesPerDay, rooms:[{id,name,room,cases,utilization,
 *                        primeTimeUtilization,nonPrimeTimeUtilization}]}>
 *   specialties:     map<name, {primeTimeShare,totalCases,averageCaseDuration,
 *                        averageTurnoverTime}>
 *   providers:       map<slug, {id,name,group,title,specialty}>
 *   trends:          map<locationKey, {utilization:[{month,value}]}>
 *   locationMetrics: map<locationKey, {opportunity:{utilizationGap,
 *                        potentialAdditionalCases,targetUtilization}, efficiency:{efficiencyRatio,
 *                        casesPerDay,turnoverTime,caseDuration}}>
 *
 * Sources: prod.or_cases, prod.or_logs, prod.case_metrics, prod.rooms,
 * prod.locations, prod.services, prod.providers, prod.specialties.
 *
 * Utilization metric: canonical OR prime-time utilization — utilized prime-time
 * minutes per room-day over a 12h (720-min) staffed prime-time day, capped at
 * 100% and averaged across room-days. primeTimeUtilization and
 * nonPrimeTimeUtilization divide the same minutes by a 10h and a 15h day.
 *
 * Design notes:
 *  - All queries respect soft deletes (is_deleted = false).
 */
class OrUtilizationService
{
    /** Staffed prime-time minutes available per room per OR day (12h). */
    private const STAFFED_PRIME_MIN = SuiteMetricCalculator::PERIOP_STAFFED_PRIME_MINUTES;

    /** Prime-time-only available minutes per room-day (10h) for primeTimeUtil. */
    private const STAFFED_CORE_MIN = SuiteMetricCalculator::PERIOP_STAFFED_CORE_MINUTES;

    /** Extended (incl. non-prime) available minutes per room-day (15h). */
    private const STAFFED_EXT_MIN = SuiteMetricCalculator::PERIOP_STAFFED_EXTENDED_MINUTES;

    /** Utilization target used by the opportunity model (%). */
    private const TARGET_UTILIZATION = 80.0;

    public function __construct(private readonly SuiteMetricCalculator $suiteMetrics) {}

    /** @return array<string,mixed> */
    public function build(): array
    {
        $loc = $this->primaryLocation();

        if ($loc === null) {
            // No live data: the dashboard shows its no-data state for empty locations.
            return [
                'locations' => (object) [],
                'specialties' => (object) [],
                'providers' => (object) [],
                'trends' => (object) [],
                'locationMetrics' => (object) [],
            ];
        }

        $locationKey = $this->locationKey($loc->abbreviation, $loc->name);

        $rooms = $this->rooms((int) $loc->location_id);
        $locAgg = $this->locationAggregates((int) $loc->location_id);
        $opportunity = $this->opportunity($locAgg, (int) $loc->location_id);
        $efficiency = $this->efficiency($locAgg);

        $locationEntry = [
            'id' => $this->slug($loc->abbreviation ?: $loc->name),
            'hospitalId' => $this->slug($loc->abbreviation ?: $loc->name),
            'hospitalName' => (string) $loc->name,
            'name' => $locationKey,
            'fullName' => (string) $loc->name,
            'utilization' => $locAgg['utilization'],
            'primeTimeUtilization' => $locAgg['primeTimeUtilization'],
            'nonPrimeTimeUtilization' => $locAgg['nonPrimeTimeUtilization'],
            'totalCases' => $locAgg['totalCases'],
            'averageCaseDuration' => $locAgg['averageCaseDuration'],
            'averageTurnoverTime' => $locAgg['averageTurnoverTime'],
            'casesPerDay' => $locAgg['casesPerDay'],
            'rooms' => $rooms,
        ];

        return [
            'locations' => [$locationKey => $locationEntry],
            'specialties' => $this->specialties((int) $loc->location_id),
            'providers' => $this->providers(),
            'trends' => [$locationKey => ['utilization' => $this->trend((int) $loc->location_id)]],
            'locationMetrics' => [
                $locationKey => [
                    'opportunity' => $opportunity,
                    'efficiency' => $efficiency,
                ],
            ],
        ];
    }

    // -----------------------------------------------------------------------
    // Location selection
    // -----------------------------------------------------------------------

    /** @return object{location_id:int,name:string,abbreviation:?string}|null */
    private function primaryLocation(): ?object
    {
        // The OR-cases-bearing location with the most activity.
        return DB::table('prod.or_cases AS oc')
            ->join('prod.locations AS l', 'l.location_id', '=', 'oc.location_id')
            ->where('oc.is_deleted', false)
            ->where('l.is_deleted', false)
            ->groupBy('l.location_id', 'l.name', 'l.abbreviation')
            ->orderByRaw('COUNT(*) DESC')
            ->selectRaw('l.location_id, l.name, l.abbreviation')
            ->first();
    }

    // -----------------------------------------------------------------------
    // Location-level aggregates
    // -----------------------------------------------------------------------

    /**
     * @return array{utilization:float|null,primeTimeUtilization:float|null,
     *               nonPrimeTimeUtilization:float|null,totalCases:int,
     *               averageCaseDuration:int|null,averageTurnoverTime:int|null,
     *               casesPerDay:float|null}
     */
    private function locationAggregates(int $locationId): array
    {
        $util = $this->primeUtilization($locationId, self::STAFFED_PRIME_MIN);
        $prime = $this->primeUtilization($locationId, self::STAFFED_CORE_MIN);
        $nonPrime = $this->primeUtilization($locationId, self::STAFFED_EXT_MIN);

        $totalCases = (int) DB::table('prod.or_cases')
            ->where('is_deleted', false)
            ->where('location_id', $locationId)
            ->count();

        $roomDays = (int) DB::table('prod.or_cases')
            ->where('is_deleted', false)
            ->where('location_id', $locationId)
            ->distinct()
            ->selectRaw('room_id, surgery_date')
            ->get()
            ->count();

        return [
            'utilization' => $util,
            'primeTimeUtilization' => $prime,
            'nonPrimeTimeUtilization' => $nonPrime,
            'totalCases' => $totalCases,
            'averageCaseDuration' => $this->avgCaseDuration($locationId),
            'averageTurnoverTime' => $this->avgTurnover($locationId),
            'casesPerDay' => $roomDays > 0 ? round($totalCases / $roomDays, 1) : null,
        ];
    }

    /**
     * Canonical prime-time utilization (%): per (room, surgery_date) sum the
     * prime-time minutes, divide by the staffed-minute denominator, cap at 100,
     * and average across room-days with recorded minutes. Higher denominator =>
     * lower utilization.
     */
    private function primeUtilization(int $locationId, int $denominatorMin): ?float
    {
        $roomDays = DB::select(
            'SELECT oc.room_id, oc.surgery_date,
                    SUM(cm.prime_time_minutes) AS occupied_minutes
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND cm.prime_time_minutes IS NOT NULL
               AND oc.location_id = ?
             GROUP BY oc.room_id, oc.surgery_date',
            [$locationId]
        );
        $values = collect($roomDays)->map(fn (object $roomDay): int|float|null => $this->suiteMetrics->utilizationPercent(
            (float) $roomDay->occupied_minutes,
            $denominatorMin,
            100,
        ))->filter(fn (int|float|null $value): bool => $value !== null);

        return $values->isEmpty() ? null : round((float) $values->avg(), 1);
    }

    private function avgCaseDuration(int $locationId): ?int
    {
        $row = DB::selectOne(
            'SELECT AVG(EXTRACT(EPOCH FROM (l.procedure_end_time - l.procedure_start_time)) / 60.0) AS dur
             FROM prod.or_cases oc
             JOIN prod.or_logs l ON l.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND l.is_deleted = false
               AND l.procedure_start_time IS NOT NULL
               AND l.procedure_end_time IS NOT NULL
               AND oc.location_id = ?',
            [$locationId]
        );

        return $row->dur !== null ? (int) round((float) $row->dur) : null;
    }

    private function avgTurnover(int $locationId): ?int
    {
        $row = DB::selectOne(
            'SELECT AVG(cm.turnover_time) AS avg_to
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND cm.turnover_time IS NOT NULL
               AND oc.location_id = ?',
            [$locationId]
        );

        return $row->avg_to !== null ? (int) round((float) $row->avg_to) : null;
    }

    // -----------------------------------------------------------------------
    // Rooms
    // -----------------------------------------------------------------------

    /**
     * @return list<array{id:string,name:string,room:string,cases:int,utilization:float|null,
     *                    primeTimeUtilization:float|null,nonPrimeTimeUtilization:float|null}>
     */
    private function rooms(int $locationId): array
    {
        // Distinct room names that actually bear cases (the seed duplicates room
        // rows, so collapse on name).
        $rows = DB::select(
            'SELECT r.name AS name, COUNT(*) AS cases
             FROM prod.or_cases oc
             JOIN prod.rooms r ON r.room_id = oc.room_id
             WHERE oc.is_deleted = false
               AND r.is_deleted = false
               AND oc.location_id = ?
             GROUP BY r.name
             ORDER BY r.name',
            [$locationId]
        );

        $rooms = [];
        foreach ($rows as $r) {
            $name = (string) $r->name;
            $rooms[] = [
                'id' => $this->slug($name),
                'name' => $name,
                'room' => $name,
                'cases' => (int) $r->cases,
                'utilization' => $this->roomUtilization($locationId, $name, self::STAFFED_PRIME_MIN),
                'primeTimeUtilization' => $this->roomUtilization($locationId, $name, self::STAFFED_CORE_MIN),
                'nonPrimeTimeUtilization' => $this->roomUtilization($locationId, $name, self::STAFFED_EXT_MIN),
            ];
        }

        return $rooms;
    }

    /** Prime-time utilization (%) for one room name at one location. */
    private function roomUtilization(int $locationId, string $roomName, int $denominatorMin): ?float
    {
        $row = DB::selectOne(
            'SELECT AVG(LEAST(100.0, 100.0 * d.pt / ?::numeric)) AS util
             FROM (
                 SELECT oc.room_id, oc.surgery_date,
                        SUM(cm.prime_time_minutes) AS pt
                 FROM prod.or_cases oc
                 JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
                 JOIN prod.rooms r ON r.room_id = oc.room_id
                 WHERE oc.is_deleted = false
                   AND cm.is_deleted = false
                   AND cm.prime_time_minutes IS NOT NULL
                   AND r.is_deleted = false
                   AND oc.location_id = ?
                   AND r.name = ?
                 GROUP BY oc.room_id, oc.surgery_date
             ) d',
            [$denominatorMin, $locationId, $roomName]
        );

        return $row->util !== null ? round((float) $row->util, 1) : null;
    }

    // -----------------------------------------------------------------------
    // Specialties (via case service)
    // -----------------------------------------------------------------------

    /**
     * primeTimeShare = prime-time minutes as a share of the service's prime,
     * non-prime and turnover minutes. It is not utilization of allocated time.
     *
     * @return array<string,array{primeTimeShare:float|null,totalCases:int,
     *               averageCaseDuration:int|null,averageTurnoverTime:int|null}>
     */
    private function specialties(int $locationId): array
    {
        $rows = DB::select(
            'SELECT s.name AS service,
                    COUNT(*) AS cases,
                    ROUND(AVG(EXTRACT(EPOCH FROM (l.procedure_end_time - l.procedure_start_time)) / 60.0)) AS dur,
                    ROUND(AVG(cm.turnover_time)) AS turnover,
                    100.0 * SUM(COALESCE(cm.prime_time_minutes, 0))
                        / NULLIF(SUM(COALESCE(cm.prime_time_minutes, 0)
                            + COALESCE(cm.non_prime_time_minutes, 0)
                            + COALESCE(cm.turnover_time, 0)), 0) AS prime_share
             FROM prod.or_cases oc
             JOIN prod.services s ON s.service_id = oc.case_service_id
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             JOIN prod.or_logs l ON l.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND l.is_deleted = false
               AND l.procedure_start_time IS NOT NULL
               AND l.procedure_end_time IS NOT NULL
               AND oc.location_id = ?
             GROUP BY s.name
             ORDER BY COUNT(*) DESC',
            [$locationId]
        );

        $specialties = [];
        foreach ($rows as $r) {
            $specialties[$this->specialtyLabel((string) $r->service)] = [
                'primeTimeShare' => $r->prime_share !== null ? round((float) $r->prime_share, 1) : null,
                'totalCases' => (int) $r->cases,
                'averageCaseDuration' => $r->dur !== null ? (int) $r->dur : null,
                'averageTurnoverTime' => $r->turnover !== null ? (int) $r->turnover : null,
            ];
        }

        return $specialties;
    }

    // -----------------------------------------------------------------------
    // Providers (surgeons)
    // -----------------------------------------------------------------------

    /**
     * @return array<string,array{id:string,name:string,group:string,
     *               title:string,specialty:string}>
     */
    private function providers(): array
    {
        $rows = DB::select(
            'SELECT p.provider_id, p.name AS name, sp.name AS specialty,
                    COUNT(oc.case_id) AS cases
             FROM prod.providers p
             JOIN prod.specialties sp ON sp.specialty_id = p.specialty_id
             LEFT JOIN prod.or_cases oc
                    ON oc.primary_surgeon_id = p.provider_id
                   AND oc.is_deleted = false
             WHERE p.is_deleted = false
               AND p.type = ?
             GROUP BY p.provider_id, p.name, sp.name
             ORDER BY COUNT(oc.case_id) DESC, p.provider_id ASC',
            ['surgeon']
        );

        $providers = [];
        foreach ($rows as $r) {
            $name = (string) $r->name;
            $specialty = $this->specialtyLabel((string) $r->specialty);
            $providers[$this->slug($name)] = [
                'id' => $this->slug($name),
                'name' => $name,
                'group' => $specialty,
                'title' => 'MD',
                'specialty' => $specialty,
            ];
        }

        return $providers;
    }

    // -----------------------------------------------------------------------
    // Monthly utilization trend
    // -----------------------------------------------------------------------

    /** @return list<array{month:string,value:float}> */
    private function trend(int $locationId): array
    {
        $rows = DB::select(
            'SELECT to_char(d.surgery_date, \'YYYY-MM\') AS ym,
                    AVG(LEAST(100.0, 100.0 * d.pt / ?::numeric)) AS util
             FROM (
                 SELECT oc.room_id, oc.surgery_date,
                        SUM(cm.prime_time_minutes) AS pt
                 FROM prod.or_cases oc
                 JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
                 WHERE oc.is_deleted = false
                   AND cm.is_deleted = false
                   AND cm.prime_time_minutes IS NOT NULL
                   AND oc.location_id = ?
                 GROUP BY oc.room_id, oc.surgery_date
             ) d
             GROUP BY to_char(d.surgery_date, \'YYYY-MM\')
             ORDER BY to_char(d.surgery_date, \'YYYY-MM\')',
            [self::STAFFED_PRIME_MIN, $locationId]
        );

        $trend = [];
        foreach ($rows as $r) {
            $trend[] = [
                'month' => Carbon::createFromFormat('!Y-m', (string) $r->ym)->format('M Y'),
                'value' => round((float) $r->util, 1),
            ];
        }

        return $trend;
    }

    // -----------------------------------------------------------------------
    // Opportunity + efficiency models
    // -----------------------------------------------------------------------

    /**
     * An estimate: the cases a month that would close the gap to the target at
     * the recorded monthly volume. Null without a recorded utilization to scale.
     *
     * @param  array{utilization:float|null,totalCases:int,...}  $agg
     * @return array{utilizationGap:float|null,potentialAdditionalCases:int|null,targetUtilization:float}
     */
    private function opportunity(array $agg, int $locationId): array
    {
        $current = $agg['utilization'];
        $gap = $current !== null ? max(0.0, round(self::TARGET_UTILIZATION - $current, 1)) : null;

        $months = (int) DB::table('prod.or_cases')
            ->where('is_deleted', false)
            ->where('location_id', $locationId)
            ->selectRaw("COUNT(DISTINCT date_trunc('month', surgery_date)) AS months")
            ->value('months');

        return [
            'utilizationGap' => $gap,
            'potentialAdditionalCases' => $gap !== null && $current > 0 && $months > 0
                ? (int) round($agg['totalCases'] / $months * $gap / $current)
                : null,
            'targetUtilization' => self::TARGET_UTILIZATION,
        ];
    }

    /**
     * @param  array{averageCaseDuration:int|null,averageTurnoverTime:int|null,casesPerDay:float|null,...}  $agg
     * @return array{efficiencyRatio:float|null,casesPerDay:float|null,turnoverTime:int|null,caseDuration:int|null}
     */
    private function efficiency(array $agg): array
    {
        $caseTime = $agg['averageCaseDuration'];
        $turnover = $agg['averageTurnoverTime'];
        $known = $caseTime !== null && $turnover !== null && $caseTime + $turnover > 0;

        return [
            'efficiencyRatio' => $known ? round(100.0 * $caseTime / ($caseTime + $turnover), 1) : null,
            'casesPerDay' => $agg['casesPerDay'],
            'turnoverTime' => $turnover,
            'caseDuration' => $caseTime,
        ];
    }

    // -----------------------------------------------------------------------
    // Misc helpers
    // -----------------------------------------------------------------------

    /** Display key for a location, e.g. "MOR OR". */
    private function locationKey(?string $abbreviation, string $name): string
    {
        $abbr = $abbreviation !== null && $abbreviation !== '' ? $abbreviation : $name;

        return trim($abbr).' OR';
    }

    /** Normalize a raw service/specialty name to the dashboard's label set. */
    private function specialtyLabel(string $name): string
    {
        return match ($name) {
            'Orthopedics' => 'Orthopaedic Surgery',
            'Cardiology' => 'Cardiac Surgery',
            default => $name,
        };
    }

    /** kebab-case slug for stable ids/keys. */
    private function slug(string $value): string
    {
        $slug = strtolower(trim($value));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';

        return trim($slug, '-');
    }
}
