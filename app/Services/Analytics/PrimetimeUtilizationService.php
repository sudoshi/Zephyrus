<?php

namespace App\Services\Analytics;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the Primetime Utilization analytics payload from the live `prod`
 * schema for PrimetimeUtilizationDashboard and its six Views (Overview, Trends,
 * DayOfWeek, LocationComparison, ProviderAnalysis, ServiceAnalysis).
 *
 * Definitions:
 *  - Prime-time utilization is the average recorded
 *    prod.block_utilization.utilization_percentage for the group. It is null
 *    where no block utilization is recorded; a single case's utilization is not
 *    a substitute for a block's.
 *  - Non-prime-time percentage is the share of recorded case minutes outside
 *    prime time (prod.case_metrics), null without recorded minutes.
 *  - Cases in prime / non-prime time are estimates: total cases times that
 *    share. Cases carry minutes of both kinds, so there is no exact count.
 *  - All queries respect soft deletes (is_deleted = false).
 */
class PrimetimeUtilizationService
{
    /**
     * Service display order for the by-service charts/tables. The seeded data
     * populates a subset; absent services simply do not appear.
     *
     * @var list<string>
     */
    private const SERVICE_ORDER = [
        'General Surgery',
        'Orthopedics',
        'Cardiology',
        'Neurosurgery',
    ];

    /** Assumed OR throughput behind the OR-day estimates (stated in the view). */
    private const CASES_PER_OR_DAY = 5.0;

    /** Group key for house-wide figures. */
    private const ALL = 'all';

    /** Working days surfaced in the weekday/day-of-week views. */
    private const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

    /** Static utilization-range color legend (mirrors the mock, not data-driven). */
    private const UTILIZATION_RANGES = [
        'low' => ['min' => 0, 'max' => 35, 'color' => '#ff9999'],
        'medium' => ['min' => 35, 'max' => 65, 'color' => '#ffcc99'],
        'high' => ['min' => 65, 'max' => 100, 'color' => '#99ff99'],
        'noData' => ['color' => '#e6e6e6'],
    ];

    /**
     * The authoritative prime-time utilization scalar (Zephyrus 2.0 P5).
     *
     * ONE formula: window average of prod.block_utilization.prime_time_percentage.
     * PerioperativeMetricsService::primetimeUtilizationPct() delegates here so
     * the OR Manager card and this dashboard can never diverge on denominator.
     * The monthly/minutes-weighted series inside build() remain chart-shaping
     * of the same source column, not competing authorities.
     */
    public function primeTimePct(?string $from, ?string $to): float
    {
        if ($from === null || $to === null) {
            return 0.0;
        }

        $row = DB::table('prod.block_utilization')
            ->where('is_deleted', false)
            ->whereBetween('date', [$from, $to])
            ->selectRaw('AVG(prime_time_percentage) AS avg_prime')
            ->first();

        return round((float) ($row->avg_prime ?? 0), 1);
    }

    /** @return array<string,mixed> */
    public function build(): array
    {
        $window = $this->dataWindow();

        $sites = $this->sites($window);
        $services = $this->services($window);

        return [
            'overallMetrics' => $this->overallMetrics($window),
            'utilizationData' => $this->utilizationData($window),
            'sites' => $sites,
            'weekdayData' => $this->weekdayData($window, $sites),
            'services' => $services,
            'providers' => $this->providers($window),
            'serviceAnalysis' => $this->serviceAnalysis($window, $services),
            'utilizationRanges' => self::UTILIZATION_RANGES,
        ];
    }

    // -----------------------------------------------------------------------
    // Working window — anchor on the available surgery_date span.
    // -----------------------------------------------------------------------

    /** @return array{from:?string,to:?string,split:?string,hasData:bool} */
    private function dataWindow(): array
    {
        $bounds = DB::table('prod.or_cases')
            ->where('is_deleted', false)
            ->selectRaw('MIN(surgery_date) AS min_d, MAX(surgery_date) AS max_d')
            ->first();

        $min = $bounds?->min_d ? Carbon::parse($bounds->min_d)->startOfDay() : null;
        $max = $bounds?->max_d ? Carbon::parse($bounds->max_d)->endOfDay() : null;

        if ($min === null || $max === null) {
            return ['from' => null, 'to' => null, 'split' => null, 'hasData' => false];
        }

        $spanDays = max(1, $min->diffInDays($max) + 1);
        $split = $max->copy()->subDays((int) floor($spanDays / 2))->startOfDay();

        return [
            'from' => $min->toDateString(),
            'to' => $max->toDateString(),
            'split' => $split->toDateString(),
            'hasData' => true,
        ];
    }

    // -----------------------------------------------------------------------
    // overallMetrics — single roll-up card values.
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return array{primeTimeUtilization:?float,nonPrimeTimePercentage:?float,totalCases:int,casesInPrimeTime:?int,casesInNonPrimeTime:?int}
     */
    private function overallMetrics(array $w): array
    {
        if (! $w['hasData']) {
            return $this->rollUp(0, 0.0, 0.0, null);
        }

        $row = DB::selectOne(
            'SELECT COUNT(*) AS total_cases,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?',
            [$w['from'], $w['to']]
        );

        return $this->rollUp(
            (int) $row->total_cases,
            (float) $row->prime_min,
            (float) $row->nonprime_min,
            $this->blockUtilizationBy('all', $w['from'], $w['to'])[self::ALL] ?? null,
        );
    }

    // -----------------------------------------------------------------------
    // utilizationData — monthly series (Overview + Trends yearly comparison).
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return list<array{month:string,utilization:?float,nonPrime:?float}>
     */
    private function utilizationData(array $w): array
    {
        if (! $w['hasData']) {
            return [];
        }

        $rows = DB::select(
            "SELECT date_trunc('month', oc.surgery_date) AS m,
                    to_char(date_trunc('month', oc.surgery_date), 'Mon YY') AS label,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?
             GROUP BY 1, 2
             ORDER BY 1",
            [$w['from'], $w['to']]
        );
        $blocks = $this->blockUtilizationBy('month', $w['from'], $w['to']);

        return array_map(fn (object $r): array => [
            'month' => (string) $r->label,
            'utilization' => $blocks[$r->label] ?? null,
            'nonPrime' => $this->nonPrimePct((float) $r->prime_min, (float) $r->nonprime_min),
        ], $rows);
    }

    // -----------------------------------------------------------------------
    // sites — per-location metrics + 6-point trend (Location/Trends/Overview).
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return array<string,array<string,mixed>>
     */
    private function sites(array $w): array
    {
        if (! $w['hasData']) {
            return [];
        }

        $locations = DB::table('prod.locations')
            ->where('is_deleted', false)
            ->orderBy('location_id')
            ->get(['location_id', 'name', 'abbreviation']);

        $blocks = $this->blockUtilizationBy('location', $w['from'], $w['to']);

        $sites = [];
        foreach ($locations as $loc) {
            $row = DB::selectOne(
                'SELECT COUNT(*) AS total_cases,
                        COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                        COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
                 FROM prod.or_cases oc
                 JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
                 WHERE oc.is_deleted = false
                   AND cm.is_deleted = false
                   AND oc.location_id = ?
                   AND oc.surgery_date >= ?
                   AND oc.surgery_date <= ?',
                [$loc->location_id, $w['from'], $w['to']]
            );

            $total = (int) ($row->total_cases ?? 0);
            if ($total <= 0) {
                continue;
            }

            $label = $this->locationLabel($loc->name, $loc->abbreviation);

            $sites[$label] = $this->rollUp(
                $total,
                (float) $row->prime_min,
                (float) $row->nonprime_min,
                $blocks[$loc->location_id] ?? null,
            ) + ['trends' => $this->siteTrends($w, $loc->location_id)];
        }

        return $sites;
    }

    /**
     * Last-six-month prime-time + non-prime trend points for a location.
     *
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return array{primeTimeUtilization:list<array{month:string,value:?float}>,nonPrimeTimePercentage:list<array{month:string,value:?float}>}
     */
    private function siteTrends(array $w, int $locationId): array
    {
        $rows = DB::select(
            "SELECT to_char(date_trunc('month', oc.surgery_date), 'Mon YY') AS label,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND oc.location_id = ?
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?
             GROUP BY date_trunc('month', oc.surgery_date), label
             ORDER BY date_trunc('month', oc.surgery_date) DESC
             LIMIT 6",
            [$locationId, $w['from'], $w['to']]
        );

        $blocks = $this->blockUtilizationBy('month', $w['from'], $w['to'], $locationId);

        $prime = [];
        $nonPrime = [];
        foreach (array_reverse($rows) as $r) {
            $label = (string) $r->label;
            $prime[] = ['month' => $label, 'value' => $blocks[$label] ?? null];
            $nonPrime[] = ['month' => $label, 'value' => $this->nonPrimePct((float) $r->prime_min, (float) $r->nonprime_min)];
        }

        return [
            'primeTimeUtilization' => $prime,
            'nonPrimeTimePercentage' => $nonPrime,
        ];
    }

    // -----------------------------------------------------------------------
    // weekdayData — per-location Mon..Fri utilization + non-prime.
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @param  array<string,array<string,mixed>>  $sites
     * @return array<string,array<string,array{utilization:?float,nonPrime:?float,cases:int}>>
     */
    private function weekdayData(array $w, array $sites): array
    {
        if (! $w['hasData'] || $sites === []) {
            return [];
        }

        $locations = DB::table('prod.locations')
            ->where('is_deleted', false)
            ->orderBy('location_id')
            ->get(['location_id', 'name', 'abbreviation']);

        $out = [];
        foreach ($locations as $loc) {
            $label = $this->locationLabel($loc->name, $loc->abbreviation);
            if (! array_key_exists($label, $sites)) {
                continue;
            }

            $rows = DB::select(
                'SELECT EXTRACT(DOW FROM oc.surgery_date)::int AS dow,
                        COUNT(*) AS cases,
                        COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                        COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
                 FROM prod.or_cases oc
                 JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
                 WHERE oc.is_deleted = false
                   AND cm.is_deleted = false
                   AND oc.location_id = ?
                   AND oc.surgery_date >= ?
                   AND oc.surgery_date <= ?
                 GROUP BY EXTRACT(DOW FROM oc.surgery_date)
                 ORDER BY 1',
                [$loc->location_id, $w['from'], $w['to']]
            );

            $byDow = array_column($rows, null, 'dow');
            $blocks = $this->blockUtilizationBy('dow', $w['from'], $w['to'], $loc->location_id);

            $days = [];
            foreach (self::WEEKDAYS as $i => $dayName) {
                $dow = $i + 1; // Monday = 1 .. Friday = 5
                $r = $byDow[$dow] ?? null;
                $days[$dayName] = [
                    'utilization' => $blocks[$dow] ?? null,
                    'nonPrime' => $r === null ? null : $this->nonPrimePct((float) $r->prime_min, (float) $r->nonprime_min),
                    'cases' => (int) ($r->cases ?? 0),
                ];
            }

            $out[$label] = $days;
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // services — per-service roll-up (ServiceAnalysis filter + general use).
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return array<string,array{primeTimeUtilization:?float,nonPrimeTimePercentage:?float,totalCases:int,casesInPrimeTime:?int,casesInNonPrimeTime:?int}>
     */
    private function services(array $w): array
    {
        if (! $w['hasData']) {
            return [];
        }

        $rows = DB::select(
            'SELECT s.name AS service,
                    COUNT(*) AS total_cases,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             JOIN prod.services s ON s.service_id = oc.case_service_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?
             GROUP BY s.name',
            [$w['from'], $w['to']]
        );

        $blocks = $this->blockUtilizationBy('service', $w['from'], $w['to']);

        $byService = [];
        foreach ($rows as $r) {
            $byService[(string) $r->service] = $this->rollUp(
                (int) $r->total_cases,
                (float) $r->prime_min,
                (float) $r->nonprime_min,
                $blocks[$r->service] ?? null,
            );
        }

        return $this->orderByService($byService);
    }

    // -----------------------------------------------------------------------
    // providers — per-surgeon roll-up (ProviderAnalysis view).
    // -----------------------------------------------------------------------

    /**
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @return array<string,array{service:string,primeTimeUtilization:?float,nonPrimeTimePercentage:?float,totalCases:int,casesInPrimeTime:?int,casesInNonPrimeTime:?int}>
     */
    private function providers(array $w): array
    {
        if (! $w['hasData']) {
            return [];
        }

        $rows = DB::select(
            'SELECT p.name AS provider,
                    sp.name AS service,
                    COUNT(*) AS total_cases,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             JOIN prod.providers p ON p.provider_id = oc.primary_surgeon_id
             LEFT JOIN prod.specialties sp ON sp.specialty_id = p.specialty_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND p.is_deleted = false
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?
             GROUP BY p.name, sp.name
             ORDER BY total_cases DESC',
            [$w['from'], $w['to']]
        );

        $blocks = $this->blockUtilizationBy('provider', $w['from'], $w['to']);

        $byProvider = [];
        foreach ($rows as $r) {
            $byProvider[(string) $r->provider] = ['service' => (string) ($r->service ?? 'Unassigned')] + $this->rollUp(
                (int) $r->total_cases,
                (float) $r->prime_min,
                (float) $r->nonprime_min,
                $blocks[$r->provider] ?? null,
            );
        }

        return $byProvider;
    }

    // -----------------------------------------------------------------------
    // serviceAnalysis — Prime Time Capacity Review table (ServiceAnalysis view).
    // -----------------------------------------------------------------------

    /**
     * "Previous" is the earlier half of the window. The OR-day and potential-case
     * figures are estimates at CASES_PER_OR_DAY; no OR allocation is recorded.
     *
     * @param  array{from:?string,to:?string,split:?string,hasData:bool}  $w
     * @param  array<string,array<string,mixed>>  $services
     * @return array<string,array<string,float|int|null>>
     */
    private function serviceAnalysis(array $w, array $services): array
    {
        if (! $w['hasData'] || $services === []) {
            return [];
        }

        $weeks = $this->windowWeeks($w);

        $priorEnd = Carbon::parse($w['split'])->subDay()->toDateString();
        $current = $this->servicePeriod($w['split'], $w['to']);
        $previous = $this->servicePeriod($w['from'], $priorEnd);

        // Weekend case counts per service.
        $weekendByService = [];
        $weekendRows = DB::select(
            'SELECT s.name AS service, COUNT(*) AS cases
             FROM prod.or_cases oc
             JOIN prod.services s ON s.service_id = oc.case_service_id
             WHERE oc.is_deleted = false
               AND EXTRACT(DOW FROM oc.surgery_date) IN (0, 6)
               AND oc.surgery_date >= ?
               AND oc.surgery_date <= ?
             GROUP BY s.name',
            [$w['from'], $w['to']]
        );
        foreach ($weekendRows as $wr) {
            $weekendByService[(string) $wr->service] = (int) $wr->cases;
        }

        $row = static function (string $key, int $cases, ?float $utilization, int $weekend) use ($current, $previous, $weeks): array {
            // Cases imply OR-days; scaling them to a full block shows the room left.
            $orsNeeded = $weeks > 0 ? round($cases / $weeks / self::CASES_PER_OR_DAY, 2) : null;
            $scale = $utilization > 0 ? 100.0 / $utilization : null;
            $orsAvailable = $scale !== null && $orsNeeded !== null ? round($orsNeeded * $scale, 2) : null;
            $potential = $scale !== null ? (int) round($cases * $scale) : null;

            return [
                'primeTimeCurrent' => $current[$key]['utilization'] ?? null,
                'primeTimePrevious' => $previous[$key]['utilization'] ?? null,
                'workDuringPrimeTimeCurrent' => $current[$key]['nonPrime'] ?? null,
                'workDuringPrimeTimePrevious' => $previous[$key]['nonPrime'] ?? null,
                'numOfCasesCurrent' => $cases,
                'potentialCases' => $potential,
                'additionalCasePotential' => $potential !== null ? $potential - $cases : null,
                'ORsPerWeekAvailable' => $orsAvailable,
                'ORsPerWeekNeeded' => $orsNeeded,
                'ORDifference' => $orsAvailable !== null ? round($orsNeeded - $orsAvailable, 2) : null,
                'numOfCasesWeekend' => $weekend,
                'ORsNeededPerWeekend' => $weeks > 0 ? round($weekend / max(1, (int) ceil($weeks)) / self::CASES_PER_OR_DAY, 2) : null,
                'percentWeekendWork' => $cases > 0 ? round(100.0 * $weekend / $cases, 1) : null,
            ];
        };

        $out = ['Grand Total' => $row(
            self::ALL,
            array_sum(array_column($services, 'totalCases')),
            $this->blockUtilizationBy('all', $w['from'], $w['to'])[self::ALL] ?? null,
            array_sum($weekendByService),
        )];
        foreach ($services as $service => $data) {
            $out[$service] = $row($service, $data['totalCases'], $data['primeTimeUtilization'], $weekendByService[$service] ?? 0);
        }

        return $out;
    }

    /**
     * Recorded utilization and non-prime share per service, plus self::ALL.
     *
     * @return array<string,array{utilization:?float,nonPrime:?float}>
     */
    private function servicePeriod(string $from, string $to): array
    {
        $rows = DB::select(
            'SELECT s.name AS service,
                    COALESCE(SUM(cm.prime_time_minutes), 0) AS prime_min,
                    COALESCE(SUM(cm.non_prime_time_minutes), 0) AS nonprime_min
             FROM prod.or_cases oc
             JOIN prod.case_metrics cm ON cm.case_id = oc.case_id
             JOIN prod.services s ON s.service_id = oc.case_service_id
             WHERE oc.is_deleted = false
               AND cm.is_deleted = false
               AND oc.surgery_date BETWEEN ? AND ?
             GROUP BY s.name',
            [$from, $to]
        );
        $blocks = $this->blockUtilizationBy('service', $from, $to);

        $out = [self::ALL => [
            'utilization' => $this->blockUtilizationBy('all', $from, $to)[self::ALL] ?? null,
            'nonPrime' => $this->nonPrimePct(
                (float) array_sum(array_column($rows, 'prime_min')),
                (float) array_sum(array_column($rows, 'nonprime_min')),
            ),
        ]];
        foreach ($rows as $r) {
            $out[(string) $r->service] = [
                'utilization' => $blocks[$r->service] ?? null,
                'nonPrime' => $this->nonPrimePct((float) $r->prime_min, (float) $r->nonprime_min),
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // Shared helpers
    // -----------------------------------------------------------------------

    /** Share of recorded case minutes outside prime time; null without minutes. */
    private function nonPrimePct(float $prime, float $nonprime): ?float
    {
        $total = $prime + $nonprime;

        return $total > 0.0 ? round(100.0 * $nonprime / $total, 2) : null;
    }

    /**
     * @return array{primeTimeUtilization:?float,nonPrimeTimePercentage:?float,totalCases:int,casesInPrimeTime:?int,casesInNonPrimeTime:?int}
     */
    private function rollUp(int $cases, float $primeMinutes, float $nonPrimeMinutes, ?float $utilization): array
    {
        $nonPrimePct = $this->nonPrimePct($primeMinutes, $nonPrimeMinutes);
        $nonPrimeCases = $nonPrimePct !== null ? (int) round($cases * $nonPrimePct / 100.0) : null;

        return [
            'primeTimeUtilization' => $utilization,
            'nonPrimeTimePercentage' => $nonPrimePct,
            'totalCases' => $cases,
            'casesInPrimeTime' => $nonPrimeCases !== null ? $cases - $nonPrimeCases : null,
            'casesInNonPrimeTime' => $nonPrimeCases,
        ];
    }

    /**
     * Average recorded block utilization (%) per group. A group with no block
     * utilization is absent, so callers read it as null.
     *
     * @param  'all'|'month'|'dow'|'location'|'service'|'provider'  $group
     * @return array<int|string,float>
     */
    private function blockUtilizationBy(string $group, string $from, string $to, ?int $locationId = null): array
    {
        $key = match ($group) {
            'all' => "'".self::ALL."'",
            'month' => "to_char(date_trunc('month', bu.date), 'Mon YY')",
            'dow' => 'EXTRACT(DOW FROM bu.date)::int',
            'location' => 'bu.location_id',
            'service' => 's.name',
            'provider' => 'p.name',
        };

        return DB::table('prod.block_utilization AS bu')
            ->when($group === 'service', fn ($q) => $q->join('prod.services AS s', 's.service_id', '=', 'bu.service_id'))
            ->when($group === 'provider', fn ($q) => $q
                ->join('prod.block_templates AS bt', 'bt.block_id', '=', 'bu.block_id')
                ->join('prod.providers AS p', 'p.provider_id', '=', 'bt.surgeon_id'))
            ->when($locationId !== null, fn ($q) => $q->where('bu.location_id', $locationId))
            ->where('bu.is_deleted', false)
            ->whereNotNull('bu.utilization_percentage')
            ->whereBetween('bu.date', [$from, $to])
            ->groupByRaw('1')
            ->selectRaw("{$key} AS grp, AVG(bu.utilization_percentage) AS util")
            ->pluck('util', 'grp')
            ->map(static fn ($util): float => round((float) $util, 2))
            ->all();
    }

    /** Number of (fractional) weeks spanned by the window. */
    private function windowWeeks(array $w): float
    {
        if (! $w['hasData'] || $w['from'] === null || $w['to'] === null) {
            return 0.0;
        }
        $days = Carbon::parse($w['from'])->diffInDays(Carbon::parse($w['to'])) + 1;

        return round(max(1, $days) / 7.0, 2);
    }

    /** Short label for a location. Falls back to the raw name. */
    private function locationLabel(string $name, ?string $abbreviation): string
    {
        return trim((string) $abbreviation) ?: $name;
    }

    /**
     * Reorder a by-service map so charts/tables render services in a stable
     * order; appends any service not in the canonical list.
     *
     * @template T
     *
     * @param  array<string,T>  $map
     * @return array<string,T>
     */
    private function orderByService(array $map): array
    {
        $ordered = [];
        foreach (self::SERVICE_ORDER as $name) {
            if (array_key_exists($name, $map)) {
                $ordered[$name] = $map[$name];
                unset($map[$name]);
            }
        }
        foreach ($map as $k => $v) {
            $ordered[$k] = $v;
        }

        return $ordered;
    }
}
