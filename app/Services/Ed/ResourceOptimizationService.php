<?php

declare(strict_types=1);

namespace App\Services\Ed;

use App\Services\Demo\FacilityTime;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * ED Resource Optimization (Predictions) payload builder.
 *
 * Produces the data consumed by resources/js/Pages/ED/Predictions/Resources.jsx:
 * recommended staffing / bed allocation derived from PREDICTED arrivals and the
 * historical acuity mix, expressed as required nurses / providers / beds by hour
 * versus what is currently available.
 *
 * Demand comes from the hourly arrival profile and ESI mix in prod.ed_visits,
 * converted with the productivity baselines below. Supply comes from the recorded
 * staffing plan and census. Without arrivals there is no forecast; without a plan
 * or census the matching `available*` value is null.
 */
class ResourceOptimizationService
{
    /** Forecast horizon in hours rendered by the required-vs-available chart. */
    private const HORIZON_HOURS = 8;

    /** Lookback window for the arrival / acuity profile. */
    private const PROFILE_DAYS = 14;

    /**
     * Acuity weights — the relative care intensity of one patient at each ESI
     * level, used to convert a raw arrival count into a weighted demand load.
     * ESI-1/2 (resuscitation/emergent) drive far more staffing than ESI-4/5.
     */
    private const ACUITY_WEIGHT = [
        1 => 3.0,
        2 => 2.2,
        3 => 1.3,
        4 => 0.7,
        5 => 0.5,
    ];

    /**
     * Productivity baselines — weighted-demand units one staffed resource can
     * absorb per hour. Lower = more staff needed. ED rules of thumb (1 nurse
     * per ~3 active patients, 1 provider per ~9, 1 bed per active patient).
     */
    private const NURSE_CAPACITY = 3.0;     // weighted patients per nurse

    private const PROVIDER_CAPACITY = 7.0;  // weighted patients per provider

    private const BED_CAPACITY = 1.6;       // weighted patients per bed-hour

    /** Assumed only when no arrival in the lookback window has an ESI. */
    private const TYPICAL_ACUITY_MIX = [1 => 0.03, 2 => 0.20, 3 => 0.48, 4 => 0.20, 5 => 0.09];

    /** Hours an ESI patient occupies a bed (drives bed demand from arrivals). */
    private const DWELL_FACTOR = 1.5;

    public function __construct(private readonly EdStaffingPlan $staffingPlan) {}

    /**
     * Build the full Resource Optimization payload.
     *
     * @return array{
     *     kpis: array<string,mixed>,
     *     forecast: list<array<string,mixed>>,
     *     staffingRecorded: bool,
     *     arrivalsRecorded: bool,
     *     recommendations: list<array<string,mixed>>,
     *     acuityMix: list<array{label:string,esi:int,pct:float}>,
     *     generatedAt: string
     * }
     */
    public function build(): array
    {
        $now = Carbon::now();

        $arrivalProfile = $this->hourlyArrivalProfile($now);
        $acuityMix = $this->acuityMix($now);

        $beds = $this->staffedBeds();
        $forecast = $arrivalProfile === []
            ? []
            : $this->assembleForecast($now, $this->requiredByHour($now, $arrivalProfile, $acuityMix ?? self::TYPICAL_ACUITY_MIX), $beds);
        $kpis = $this->kpis($forecast, $beds, $acuityMix);
        $recommendations = $this->recommendations($forecast);

        return [
            'kpis' => $kpis,
            'forecast' => $forecast,
            'staffingRecorded' => collect($forecast)->contains(fn (array $slot): bool => $slot['availableNurses'] !== null),
            'arrivalsRecorded' => $arrivalProfile !== [],
            'recommendations' => $recommendations,
            'acuityMix' => $acuityMix === null ? [] : $this->acuityMixView($acuityMix),
            'generatedAt' => $now->toIso8601String(),
        ];
    }

    // -----------------------------------------------------------------------
    // Available resources
    // -----------------------------------------------------------------------

    /** Staffed ED beds from the latest census, else the bed inventory, else unknown. */
    private function staffedBeds(): ?int
    {
        $staffed = (int) DB::table('prod.census_snapshots')
            ->whereIn('unit_id', DB::table('prod.units')->select('unit_id')->where('type', 'ed')->where('is_deleted', false))
            ->orderByDesc('captured_at')
            ->value('staffed_beds');

        if ($staffed <= 0) {
            $staffed = DB::table('prod.beds')->whereIn('unit_id', DB::table('prod.units')->select('unit_id')->where('type', 'ed')->where('is_deleted', false))->where('is_deleted', false)->count();
        }

        return $staffed > 0 ? $staffed : null;
    }

    // -----------------------------------------------------------------------
    // Historical arrival profile (avg arrivals per clock-hour)
    // -----------------------------------------------------------------------

    /**
     * Average arrivals for each clock-hour (0..23) over the lookback window.
     * Scaled by the actual number of distinct calendar days observed so a short
     * seed window (e.g. 1 day) does not collapse every prediction to 1.
     *
     * @return array<int,float> hour-of-day => avg arrivals/hour
     */
    private function hourlyArrivalProfile(Carbon $now): array
    {
        $window = $now->copy()->subDays(self::PROFILE_DAYS);

        $rows = DB::table('prod.ed_visits')
            ->where('is_deleted', false)
            ->whereBetween('arrived_at', [$window, $now])
            ->selectRaw(
                'EXTRACT(HOUR FROM arrived_at)::int AS hr,
                 COUNT(*) AS cnt,
                 COUNT(DISTINCT arrived_at::date) AS days'
            )
            ->groupBy('hr')
            ->get();

        $profile = [];
        foreach ($rows as $row) {
            $days = max(1, (int) $row->days);
            $profile[(int) $row->hr] = (float) $row->cnt / $days;
        }

        return $profile;
    }

    // -----------------------------------------------------------------------
    // Acuity mix (historical ESI distribution -> normalized shares)
    // -----------------------------------------------------------------------

    /**
     * Normalized share of arrivals at each ESI level over the lookback window.
     *
     * @return array<int,float>|null esi (1..5) => share (sums to 1.0); null when none recorded
     */
    private function acuityMix(Carbon $now): ?array
    {
        $window = $now->copy()->subDays(self::PROFILE_DAYS);

        $rows = DB::table('prod.ed_visits')
            ->where('is_deleted', false)
            ->whereBetween('arrived_at', [$window, $now])
            ->whereNotNull('esi_level')
            ->selectRaw('esi_level, COUNT(*) AS cnt')
            ->groupBy('esi_level')
            ->pluck('cnt', 'esi_level')
            ->toArray();

        $total = (int) array_sum($rows);

        if ($total === 0) {
            return null;
        }

        $mix = [];
        for ($esi = 1; $esi <= 5; $esi++) {
            $mix[$esi] = (int) ($rows[$esi] ?? 0) / $total;
        }

        return $mix;
    }

    // -----------------------------------------------------------------------
    // Per-hour forecast (required vs available)
    // -----------------------------------------------------------------------

    /**
     * For each of the next HORIZON_HOURS, project arrivals from the clock-hour
     * profile, convert to acuity-weighted demand, and translate that into the
     * nurses / providers / beds REQUIRED (independent of the roster). The roster
     * is sized off these values, so this runs first.
     *
     * @param  array<int,float>  $arrivalProfile
     * @param  array<int,float>  $acuityMix
     * @return list<array{
     *     hour:string,
     *     predictedArrivals:int,
     *     weightedDemand:float,
     *     requiredNurses:int,
     *     requiredProviders:int,
     *     requiredBeds:int
     * }>
     */
    private function requiredByHour(Carbon $now, array $arrivalProfile, array $acuityMix): array
    {
        // Average acuity weight of one arriving patient, given the mix.
        $avgWeight = 0.0;
        foreach (self::ACUITY_WEIGHT as $esi => $weight) {
            $avgWeight += $weight * ($acuityMix[$esi] ?? 0.0);
        }
        if ($avgWeight <= 0.0) {
            $avgWeight = 1.3; // ESI-3 fallback
        }

        $required = [];
        for ($i = 1; $i <= self::HORIZON_HOURS; $i++) {
            $slot = $now->copy()->addHours($i);
            $hr = (int) $slot->format('G');

            $predicted = (int) round($arrivalProfile[$hr] ?? 0.0);

            // Weighted demand for the hour: arrivals carry their acuity load, plus
            // residual dwell load from the prior hour's arrivals occupying beds.
            $arrivalLoad = $predicted * $avgWeight;
            $weightedDemand = round($arrivalLoad * self::DWELL_FACTOR, 1);

            $required[] = [
                'hour' => $slot->copy()->setTimezone(FacilityTime::zone())->format('H:00'),
                'predictedArrivals' => $predicted,
                'weightedDemand' => $weightedDemand,
                'requiredNurses' => (int) ceil($weightedDemand / self::NURSE_CAPACITY),
                'requiredProviders' => (int) ceil($weightedDemand / self::PROVIDER_CAPACITY),
                'requiredBeds' => (int) ceil($weightedDemand / self::BED_CAPACITY),
            ];
        }

        return $required;
    }

    /**
     * Compare each hour with the staff scheduled for the shift that covers it.
     * An unrecorded roster or bed count stays null and is never compared.
     *
     * @param  list<array<string,mixed>>  $required
     * @return list<array<string,mixed>>
     */
    private function assembleForecast(Carbon $now, array $required, ?int $beds): array
    {
        return array_map(function (array $row, int $index) use ($now, $beds): array {
            $staff = $this->staffingPlan->covering($now->copy()->addHours($index + 1));
            $slot = $row + [
                'availableNurses' => $staff['rn']['scheduled'] ?? null,
                'availableProviders' => $staff['provider']['scheduled'] ?? null,
                'availableBeds' => $beds,
            ];

            return $slot + ['status' => $this->slotStatus($slot)];
        }, $required, array_keys($required));
    }

    /**
     * Classify an hour by its worst known gap. An hour is only "optimal" when
     * every resource could be compared.
     *
     * @param  array<string,mixed>  $slot
     * @return string 'critical'|'warning'|'optimal'|'unknown'
     */
    private function slotStatus(array $slot): string
    {
        $gaps = array_map(
            fn (string $resource): ?int => $this->gap($slot, $resource),
            ['Nurses', 'Providers', 'Beds'],
        );
        $worst = max(0, ...array_map(intval(...), $gaps));

        return match (true) {
            $worst >= 2 => 'critical',
            $worst >= 1 => 'warning',
            in_array(null, $gaps, true) => 'unknown',
            default => 'optimal',
        };
    }

    /** @param  array<string,mixed>  $slot */
    private function gap(array $slot, string $resource): ?int
    {
        return $slot['available'.$resource] === null ? null : $slot['required'.$resource] - $slot['available'.$resource];
    }

    // -----------------------------------------------------------------------
    // KPI tiles
    // -----------------------------------------------------------------------

    /**
     * Headline KPIs: peak demand hour, max staffing gap, projected bed pressure,
     * and the predicted total arrivals across the horizon.
     *
     * @param  list<array<string,mixed>>  $forecast
     * @param  array<int,float>|null  $acuityMix
     * @return array{
     *     peakArrivals:array<string,mixed>,
     *     nurseGap:array<string,mixed>,
     *     bedPressure:array<string,mixed>,
     *     highAcuityShare:array<string,mixed>
     * }
     */
    private function kpis(array $forecast, ?int $beds, ?array $acuityMix): array
    {
        if ($forecast === []) {
            return [
                'peakArrivals' => ['value' => null, 'hour' => null],
                'nurseGap' => ['value' => null, 'hour' => null],
                'bedPressure' => ['value' => null],
                'highAcuityShare' => ['value' => null],
            ];
        }

        // Peak predicted arrivals.
        $peak = $forecast[0];
        foreach ($forecast as $slot) {
            if ($slot['predictedArrivals'] > $peak['predictedArrivals']) {
                $peak = $slot;
            }
        }

        // Largest nurse shortfall over the hours that have a recorded roster.
        $maxNurseGap = null;
        $maxNurseGapHour = $forecast[0]['hour'];
        foreach ($forecast as $slot) {
            $gap = $this->gap($slot, 'Nurses');
            if ($gap !== null && max(0, $gap) > ($maxNurseGap ?? -1)) {
                $maxNurseGap = max(0, $gap);
                $maxNurseGapHour = $slot['hour'];
            }
        }

        // Peak bed pressure (required beds / staffed beds, %).
        $bedPressure = $beds === null
            ? null
            : (int) round(100.0 * max(array_column($forecast, 'requiredBeds')) / $beds);

        // High-acuity (ESI 1-2) share of the forecast mix.
        $highAcuityShare = $acuityMix === null ? null : (int) round(100.0 * (($acuityMix[1] ?? 0.0) + ($acuityMix[2] ?? 0.0)));

        return [
            'peakArrivals' => [
                'value' => (int) $peak['predictedArrivals'],
                'hour' => $peak['hour'],
            ],
            'nurseGap' => [
                'value' => $maxNurseGap,
                'hour' => $maxNurseGapHour,
            ],
            'bedPressure' => [
                'value' => $bedPressure,
            ],
            'highAcuityShare' => [
                'value' => $highAcuityShare,
            ],
        ];
    }

    // -----------------------------------------------------------------------
    // Recommendations
    // -----------------------------------------------------------------------

    /**
     * Actionable allocation recommendations derived from the forecast gaps.
     * Ordered by severity. When no gap exists a single note says so; without a
     * forecast there is nothing to recommend.
     *
     * @param  list<array<string,mixed>>  $forecast
     * @return list<array{id:int,priority:string,resource:string,hour:string,detail:string,delta:int}>
     */
    private function recommendations(array $forecast): array
    {
        if ($forecast === []) {
            return [];
        }

        $out = [];
        $id = 1;

        foreach ($forecast as $slot) {
            $nurseGap = $this->gap($slot, 'Nurses') ?? 0;
            $providerGap = $this->gap($slot, 'Providers') ?? 0;
            $bedGap = $this->gap($slot, 'Beds') ?? 0;

            if ($nurseGap > 0) {
                $out[] = [
                    'id' => $id++,
                    'priority' => $nurseGap >= 2 ? 'critical' : 'warning',
                    'resource' => 'Nursing',
                    'hour' => (string) $slot['hour'],
                    'detail' => sprintf(
                        'Add %d nurse%s for %d predicted arrivals',
                        $nurseGap,
                        $nurseGap === 1 ? '' : 's',
                        (int) $slot['predictedArrivals']
                    ),
                    'delta' => $nurseGap,
                ];
            }

            if ($providerGap > 0) {
                $out[] = [
                    'id' => $id++,
                    'priority' => $providerGap >= 2 ? 'critical' : 'warning',
                    'resource' => 'Provider',
                    'hour' => (string) $slot['hour'],
                    'detail' => sprintf(
                        'Add %d provider%s to hold door-to-provider target',
                        $providerGap,
                        $providerGap === 1 ? '' : 's'
                    ),
                    'delta' => $providerGap,
                ];
            }

            if ($bedGap > 0) {
                $out[] = [
                    'id' => $id++,
                    'priority' => $bedGap >= 2 ? 'critical' : 'warning',
                    'resource' => 'Beds',
                    'hour' => (string) $slot['hour'],
                    'detail' => sprintf(
                        'Open %d additional bed%s or expedite dispositions',
                        $bedGap,
                        $bedGap === 1 ? '' : 's'
                    ),
                    'delta' => $bedGap,
                ];
            }
        }

        // Severity ordering: critical first, then by largest delta.
        usort($out, static function (array $a, array $b): int {
            $rank = static fn (string $p): int => $p === 'critical' ? 0 : 1;
            $byPriority = $rank($a['priority']) <=> $rank($b['priority']);

            return $byPriority !== 0 ? $byPriority : $b['delta'] <=> $a['delta'];
        });

        // Cap and re-number to keep the list digestible and stable.
        $out = array_slice($out, 0, 8);
        foreach ($out as $idx => &$rec) {
            $rec['id'] = $idx + 1;
        }
        unset($rec);

        if ($out === []) {
            $out[] = [
                'id' => 1,
                'priority' => 'info',
                'resource' => 'Staffing',
                'hour' => 'Next 8h',
                'detail' => collect($forecast)->contains('status', 'unknown')
                    ? 'No gap found, but some hours have no recorded roster to compare'
                    : 'Scheduled staff and beds cover predicted demand',
                'delta' => 0,
            ];
        }

        return $out;
    }

    // -----------------------------------------------------------------------
    // Acuity mix view shape
    // -----------------------------------------------------------------------

    /**
     * Render the normalized acuity mix as labelled rows for the UI.
     *
     * @param  array<int,float>  $acuityMix
     * @return list<array{label:string,esi:int,pct:float}>
     */
    private function acuityMixView(array $acuityMix): array
    {
        $labels = [
            1 => 'Resuscitation',
            2 => 'Emergent',
            3 => 'Urgent',
            4 => 'Semi-Urgent',
            5 => 'Non-Urgent',
        ];

        $out = [];
        for ($esi = 1; $esi <= 5; $esi++) {
            $share = $acuityMix[$esi] ?? 0.0;
            $out[] = [
                'label' => $labels[$esi],
                'esi' => $esi,
                'pct' => round(100.0 * $share, 1),
            ];
        }

        return $out;
    }
}
