<?php

declare(strict_types=1);

namespace App\Services\Ed;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the ED Resource Management (Operations) page payload from the live
 * `prod` schema.
 *
 * Beds come from prod.beds / prod.census_snapshots, demand from prod.ed_visits
 * and staffing from prod.staffing_plans. No source records beds per care area or
 * equipment, so those rows exist only in demo mode and are listed in
 * `simulatedFields`. Without a staffing plan, coverage is null, not 100%.
 *
 * @phpstan-type ResourceRow array{
 *     id:string,
 *     name:string,
 *     category:string,
 *     icon:string,
 *     total:int,
 *     inUse:int,
 *     available:int,
 *     utilization:int,
 *     status:string
 * }
 */
class ResourceManagementService
{
    public function __construct(private readonly EdStaffingPlan $staffingPlan) {}

    /** Utilization thresholds (percent) that drive the status pairing. */
    private const UTIL_CRITICAL = 90;

    private const UTIL_WARNING = 75;

    /**
     * The five ED care areas, with their share of total staffed beds and an
     * icon. Shares sum to 1.0; the remainder lands in the last bucket. Mirrors
     * EdDashboardService::bedCategories so the two pages stay consistent.
     *
     * @var array<string,array{label:string,share:float,icon:string}>
     */
    private const CARE_AREAS = [
        'trauma' => ['label' => 'Trauma Bays', 'share' => 0.09, 'icon' => 'heroicons:bolt'],
        'acute' => ['label' => 'Acute Care', 'share' => 0.55, 'icon' => 'heroicons:heart'],
        'fastTrack' => ['label' => 'Fast Track', 'share' => 0.18, 'icon' => 'heroicons:forward'],
        'behavioral' => ['label' => 'Behavioral Health', 'share' => 0.09, 'icon' => 'heroicons:shield-check'],
        'isolation' => ['label' => 'Isolation Rooms', 'share' => 0.09, 'icon' => 'heroicons:lock-closed'],
    ];

    private const STAFF_ROLES = [
        'provider' => ['Providers', 'heroicons:user'],
        'rn' => ['Nurses', 'heroicons:user-group'],
        'tech' => ['Technicians', 'heroicons:wrench-screwdriver'],
    ];

    /**
     * Assemble the full Resource Management payload.
     *
     * @return array{
     *     summary:array<string,mixed>,
     *     resources:list<ResourceRow>,
     *     capacityChart:array{labels:list<string>,capacity:list<int>,demand:list<int>},
     *     simulatedFields:list<string>,
     *     observedAt:string|null,
     *     generatedAt:string
     * }
     */
    public function build(): array
    {
        $now = Carbon::now();

        $census = $this->edCensus();
        $active = $this->activeVisits($now);
        $beds = $this->bedInventory($census, $active);

        $simulate = (bool) config('demo.enabled');

        $roomRows = $simulate
            ? $this->roomResources($beds, $active)
            : [$this->resourceRow('room-ed', 'ED beds', 'Rooms', 'heroicons:heart', $beds['total'], $beds['occupied'])];
        $equipmentRows = $simulate ? $this->equipmentResources($beds, $active) : [];
        $staffing = $this->staffingPlan->covering($now);

        return [
            'summary' => $this->summary($beds, $active, $staffing, $equipmentRows),
            'resources' => [...$roomRows, ...$this->staffingResources($staffing), ...$equipmentRows],
            'capacityChart' => $this->capacityChart($beds, $staffing, $equipmentRows),
            'simulatedFields' => $simulate ? ['care areas', 'equipment'] : [],
            'observedAt' => $census['captured_at'],
            'generatedAt' => $now->toIso8601String(),
        ];
    }

    // -----------------------------------------------------------------------
    // Census + active cohort (idioms shared with EdDashboardService)
    // -----------------------------------------------------------------------

    /**
     * Latest census snapshot for the ED unit.
     *
     * @return array{staffed_beds:int,occupied:int,available:int,blocked:int,captured_at:string|null}
     */
    private function edCensus(): array
    {
        $row = DB::table('prod.census_snapshots')
            ->whereIn('unit_id', DB::table('prod.units')->select('unit_id')->where('type', 'ed')->where('is_deleted', false))
            ->orderByDesc('captured_at')
            ->first(['staffed_beds', 'occupied', 'available', 'blocked', 'captured_at']);

        return [
            'staffed_beds' => (int) ($row->staffed_beds ?? 0),
            'occupied' => (int) ($row->occupied ?? 0),
            'available' => (int) ($row->available ?? 0),
            'blocked' => (int) ($row->blocked ?? 0),
            'captured_at' => $row === null ? null : Carbon::parse($row->captured_at)->toIso8601String(),
        ];
    }

    /**
     * Counts for ED patients currently in the department (arrived, not yet
     * departed).
     *
     * @return array{count:int,waiting:int,treating:int,boarding:int,critical:int}
     */
    private function activeVisits(Carbon $now): array
    {
        $row = DB::table('prod.ed_visits')
            ->where('is_deleted', false)
            ->where('arrived_at', '<=', $now)
            ->whereNull('departed_at')
            ->selectRaw(
                'COUNT(*) AS cnt,
                 SUM(CASE WHEN provider_seen_at IS NULL THEN 1 ELSE 0 END) AS waiting,
                 SUM(CASE WHEN provider_seen_at IS NOT NULL THEN 1 ELSE 0 END) AS treating,
                 SUM(CASE WHEN disposition = ? AND bed_assigned_at IS NULL THEN 1 ELSE 0 END) AS boarding,
                 SUM(CASE WHEN esi_level <= 2 THEN 1 ELSE 0 END) AS critical',
                ['admitted']
            )
            ->first();

        return [
            'count' => (int) ($row->cnt ?? 0),
            'waiting' => (int) ($row->waiting ?? 0),
            'treating' => (int) ($row->treating ?? 0),
            'boarding' => (int) ($row->boarding ?? 0),
            'critical' => (int) ($row->critical ?? 0),
        ];
    }

    // -----------------------------------------------------------------------
    // Bed inventory (staffed view from census, physical mix from prod.beds)
    // -----------------------------------------------------------------------

    /**
     * Reconcile the census snapshot (staffed headline view) with the physical
     * prod.beds status mix. Prefer the snapshot for the headline numbers; fall
     * back to the physical table when no snapshot exists.
     *
     * @param  array{staffed_beds:int,occupied:int,available:int,blocked:int}  $census
     * @param  array{count:int}  $active
     * @return array{total:int,occupied:int,available:int,cleaning:int,blocked:int}
     */
    private function bedInventory(array $census, array $active): array
    {
        $bedRows = DB::table('prod.beds')
            ->whereIn('unit_id', DB::table('prod.units')->select('unit_id')->where('type', 'ed')->where('is_deleted', false))
            ->where('is_deleted', false)
            ->selectRaw('status, COUNT(*) AS cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status')
            ->toArray();

        $physicalTotal = (int) array_sum($bedRows);
        $physOccupied = (int) ($bedRows['occupied'] ?? 0);
        $cleaning = (int) ($bedRows['dirty'] ?? 0);
        $blockedBeds = (int) ($bedRows['blocked'] ?? 0);
        $availableBeds = (int) ($bedRows['available'] ?? 0);

        // Headline total: staffed beds from the snapshot, else physical count,
        // else at least the live census so utilization never divides by zero.
        $total = $census['staffed_beds'] > 0
            ? $census['staffed_beds']
            : max($physicalTotal, $active['count'], 1);

        // Occupied and available come from the same source. A snapshot that
        // reports nobody in a bed is not used for occupancy, so its available
        // count is not used either: beside the physical occupied count it would
        // show the same beds as both occupied and open.
        $censusCounted = $census['occupied'] > 0;
        $occupied = $censusCounted ? $census['occupied'] : $physOccupied;
        // When neither the snapshot nor the bed table records anyone in a
        // bed, the patients currently in the department are the only count
        // there is. The care-area rows already use it, so the headline does
        // too: otherwise the page shows every bed open above rows in use.
        if ($occupied === 0) {
            $occupied = min($active['count'], $total);
        }
        $blocked = $census['blocked'] > 0 ? $census['blocked'] : $blockedBeds;

        $available = $censusCounted && $census['available'] > 0
            ? $census['available']
            : max(0, $total - $occupied - $cleaning - $blocked);
        if ($available === 0 && $availableBeds > 0) {
            $available = $availableBeds;
        }

        return [
            'total' => $total,
            'occupied' => min($occupied, $total),
            'available' => min($available, $total),
            'cleaning' => min($cleaning, $total),
            'blocked' => min($blocked, $total),
        ];
    }

    // -----------------------------------------------------------------------
    // Care-area resources (demo mode only)
    // -----------------------------------------------------------------------

    /**
     * One resource row per ED care area. Each area's bed count is a deterministic
     * share of the staffed total; occupancy is distributed proportionally to the
     * live ED occupancy so the rows always reconcile to the headline figures.
     *
     * @param  array{total:int,occupied:int,available:int,cleaning:int,blocked:int}  $beds
     * @param  array{count:int}  $active
     * @return list<ResourceRow>
     */
    private function roomResources(array $beds, array $active): array
    {
        $total = $beds['total'];
        $occupied = max($beds['occupied'], $active['count']);
        $occupied = min($occupied, $total);

        // Split total beds across the care areas (remainder to the last bucket).
        $keys = array_keys(self::CARE_AREAS);
        $areaTotals = [];
        $assigned = 0;
        foreach ($keys as $i => $key) {
            if ($i === count($keys) - 1) {
                $areaTotals[$key] = max(0, $total - $assigned);
            } else {
                $areaTotals[$key] = (int) round($total * self::CARE_AREAS[$key]['share']);
                $assigned += $areaTotals[$key];
            }
        }

        $rows = [];
        $occRemaining = $occupied;
        foreach ($keys as $i => $key) {
            $cap = $areaTotals[$key];
            // Proportional occupancy, with the remainder absorbed by the last area.
            if ($i === count($keys) - 1) {
                $inUse = max(0, min($cap, $occRemaining));
            } else {
                $inUse = $total > 0 ? min($cap, (int) round($occupied * $cap / $total)) : 0;
                $occRemaining = max(0, $occRemaining - $inUse);
            }

            $meta = self::CARE_AREAS[$key];
            $rows[] = $this->resourceRow(
                id: 'room-'.$key,
                name: $meta['label'],
                category: 'Rooms',
                icon: $meta['icon'],
                total: $cap,
                inUse: $inUse,
            );
        }

        return $rows;
    }

    // -----------------------------------------------------------------------
    // Equipment resources (demo mode only)
    // -----------------------------------------------------------------------

    /**
     * Demonstration equipment inventory sized off beds and acuity. Mirrors
     * EdDashboardService::resources so both surfaces agree on the counts.
     *
     * @param  array{total:int,occupied:int}  $beds
     * @param  array{count:int,critical:int}  $active
     * @return list<ResourceRow>
     */
    private function equipmentResources(array $beds, array $active): array
    {
        $total = max(1, $beds['total']);
        $census = max($beds['occupied'], $active['count']);

        $monitorsTotal = $total;
        $monitorsInUse = min($monitorsTotal, $census);

        $ventTotal = max(4, (int) ceil($total / 8));
        $ventInUse = min($ventTotal, (int) round($active['critical'] * 0.6));

        $infusionTotal = max(6, (int) ceil($total * 0.75));
        $infusionInUse = min($infusionTotal, (int) round($census * 0.7));

        $xrayTotal = 2;
        $xrayInUse = $census > $total * 0.6 ? 1 : 0;

        return [
            $this->resourceRow('eq-monitors', 'Cardiac Monitors', 'Equipment', 'heroicons:signal', $monitorsTotal, $monitorsInUse),
            $this->resourceRow('eq-ventilators', 'Ventilators', 'Equipment', 'heroicons:bolt', $ventTotal, $ventInUse),
            $this->resourceRow('eq-infusion', 'Infusion Pumps', 'Equipment', 'heroicons:beaker', $infusionTotal, $infusionInUse),
            $this->resourceRow('eq-xray', 'Portable X-Ray', 'Equipment', 'heroicons:camera', $xrayTotal, $xrayInUse),
        ];
    }

    // -----------------------------------------------------------------------
    // Staffing (recorded plan for the current shift)
    // -----------------------------------------------------------------------

    /**
     * Present staff against the required count; utilization reads as demand on
     * the people who are actually there.
     *
     * @param  array<string,array{required:int,scheduled:int,present:int}>  $staffing
     * @return list<ResourceRow>
     */
    private function staffingResources(array $staffing): array
    {
        $rows = [];
        foreach (self::STAFF_ROLES as $role => [$label, $icon]) {
            if (isset($staffing[$role])) {
                $row = $this->resourceRow('staff-'.$role, $label, 'Staffing', $icon, $staffing[$role]['present'], $staffing[$role]['required']);
                // A role is judged on coverage, as in the summary: everyone
                // required being present is covered, not a critical load.
                $row['status'] = $this->coverageStatus($staffing[$role]['present'], $staffing[$role]['required']);
                $rows[] = $row;
            }
        }

        return $rows;
    }

    // -----------------------------------------------------------------------
    // Summary KPIs
    // -----------------------------------------------------------------------

    /**
     * @param  array{total:int,occupied:int,available:int,cleaning:int,blocked:int}  $beds
     * @param  array{count:int,boarding:int,critical:int}  $active
     * @param  array<string,array{required:int,scheduled:int,present:int}>  $staffing
     * @param  list<ResourceRow>  $equipment
     * @return array<string,mixed>
     */
    private function summary(array $beds, array $active, array $staffing, array $equipment): array
    {
        $total = max(1, $beds['total']);
        $occupied = min($beds['occupied'], $total);
        $occupancy = (int) round($occupied / $total * 100);

        $nurses = $staffing['rn'] ?? null;
        $nurseCoverage = $nurses === null || $nurses['required'] === 0
            ? null
            : (int) round($nurses['present'] / $nurses['required'] * 100);

        $eqTotal = array_sum(array_column($equipment, 'total'));
        $eqInUse = array_sum(array_column($equipment, 'inUse'));
        $eqUtil = $eqTotal > 0 ? (int) round($eqInUse / $eqTotal * 100) : null;

        return [
            'occupancy' => [
                'value' => $occupancy,
                'occupied' => $occupied,
                'total' => $beds['total'],
                'status' => $this->thresholdStatus($occupancy),
            ],
            'availableBeds' => [
                'value' => $beds['available'],
                'cleaning' => $beds['cleaning'],
                'blocked' => $beds['blocked'],
                // Fewer free beds is worse: invert for the threshold read.
                'status' => $beds['available'] <= 2 ? 'critical' : ($beds['available'] <= 5 ? 'warning' : 'success'),
            ],
            'nurseCoverage' => $nurseCoverage === null ? null : [
                'value' => $nurseCoverage,
                'present' => $nurses['present'],
                'required' => $nurses['required'],
                // Coverage below demand is worse.
                'status' => $this->coverageStatus($nurses['present'], $nurses['required']),
            ],
            'equipmentUtilization' => $eqUtil === null ? null : [
                'value' => $eqUtil,
                'inUse' => $eqInUse,
                'total' => $eqTotal,
                'status' => $this->thresholdStatus($eqUtil),
            ],
            'boarding' => [
                'value' => $active['boarding'],
                'status' => $active['boarding'] >= 3 ? 'critical' : ($active['boarding'] >= 1 ? 'warning' : 'success'),
            ],
        ];
    }

    // -----------------------------------------------------------------------
    // Capacity vs demand chart series
    // -----------------------------------------------------------------------

    /**
     * Grouped bar series comparing capacity against current demand per resource
     * class, for @/Components/Dashboard/Charts/BarChart.
     *
     * @param  array{total:int,occupied:int}  $beds
     * @param  array<string,array{required:int,scheduled:int,present:int}>  $staffing
     * @param  list<ResourceRow>  $equipment
     * @return array{labels:list<string>,capacity:list<int>,demand:list<int>}
     */
    private function capacityChart(array $beds, array $staffing, array $equipment): array
    {
        $labels = ['Beds'];
        $capacity = [$beds['total']];
        $demand = [min($beds['occupied'], $beds['total'])];

        foreach (self::STAFF_ROLES as $role => [$label]) {
            if (isset($staffing[$role])) {
                $labels[] = $label;
                $capacity[] = $staffing[$role]['present'];
                $demand[] = $staffing[$role]['required'];
            }
        }

        if ($equipment !== []) {
            $labels[] = 'Equipment';
            $capacity[] = (int) array_sum(array_column($equipment, 'total'));
            $demand[] = (int) array_sum(array_column($equipment, 'inUse'));
        }

        return [
            'labels' => $labels,
            'capacity' => $capacity,
            'demand' => $demand,
        ];
    }

    // -----------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------

    /**
     * Build one normalized resource row with utilization + status pairing.
     *
     * @return ResourceRow
     */
    private function resourceRow(
        string $id,
        string $name,
        string $category,
        string $icon,
        int $total,
        int $inUse,
    ): array {
        $total = max(0, $total);
        $inUse = max(0, $inUse);
        $available = max(0, $total - $inUse);
        $utilization = $total > 0 ? (int) round($inUse / $total * 100) : 0;

        return [
            'id' => $id,
            'name' => $name,
            'category' => $category,
            'icon' => $icon,
            'total' => $total,
            'inUse' => $inUse,
            'available' => $available,
            'utilization' => $utilization,
            'status' => $this->thresholdStatus($utilization),
        ];
    }

    /**
     * Staffing status from coverage: present against required. Covered at
     * 100%, a warning from 85%, critical below that.
     */
    private function coverageStatus(int $present, int $required): string
    {
        if ($required <= 0) {
            return 'success';
        }
        $coverage = (int) round($present / $required * 100);

        return $coverage >= 100 ? 'success' : ($coverage >= 85 ? 'warning' : 'critical');
    }

    /**
     * Map a utilization percentage onto a healthcare status token name.
     * (Color is applied client-side and is always paired with a label/icon.)
     */
    private function thresholdStatus(int $utilization): string
    {
        if ($utilization >= self::UTIL_CRITICAL) {
            return 'critical';
        }
        if ($utilization >= self::UTIL_WARNING) {
            return 'warning';
        }

        return 'success';
    }
}
