<?php

namespace App\Services;

use App\Models\PdsaCycle;
use App\Models\User;
use App\Support\Hospital\HospitalManifest;
use App\Support\Operations\DurationFormatter;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DashboardService
{
    private readonly HospitalManifest $hospital;

    public function __construct(?HospitalManifest $hospital = null)
    {
        $this->hospital = $hospital ?? app(HospitalManifest::class);
    }

    /**
     * Update the user's workflow preference.
     */
    public function updateWorkflowPreference(User $user, string $workflow): void
    {
        $user->update(['workflow_preference' => $workflow]);
    }

    /**
     * Get improvement dashboard stats.
     */
    public function getImprovementStats(): array
    {
        $activePdsa = PdsaCycle::where('is_deleted', false)->where('status', 'active')->count();
        $totalPdsa = PdsaCycle::where('is_deleted', false)->count();

        return [
            'total' => $totalPdsa,
            'activePDSA' => $activePdsa,
            'opportunities' => count($this->getOpportunities()),
            'libraryItems' => count($this->getLibraryResources()),
        ];
    }

    /**
     * Operational signals for the Bottlenecks page. `checks` says how many records
     * each rule could evaluate, so a source with no data never reads as clear.
     *
     * @return array{
     *     bottleneckData: list<array<string, mixed>>,
     *     checks: list<array{key: string, label: string, evaluated: int}>,
     *     stats: array{active: int, patientImpact: int}
     * }
     */
    public function getBottleneckStats(): array
    {
        $checks = [
            $this->longStayCheck(),
            $this->orGapCheck(),
            $this->blockedBedCheck(),
            $this->urgentTransportCheck(),
            $this->edStayCheck(),
        ];

        $rows = collect($checks)->pluck('row')->filter()->sortByDesc('impactScore')->values()
            ->map(fn (array $row, int $index): array => ['rank' => $index + 1] + $row);

        return [
            'bottleneckData' => $rows->all(),
            'checks' => array_map(fn (array $check): array => [
                'key' => $check['key'], 'label' => $check['label'], 'evaluated' => $check['evaluated'],
            ], $checks),
            'stats' => [
                'active' => $rows->count(),
                // Beds, room gaps and transport requests are not patients.
                'patientImpact' => (int) $rows->where('countUnit', 'patients')->sum('count'),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>|null  $row
     * @return array{key: string, label: string, evaluated: int, row: array<string, mixed>|null}
     */
    private function bottleneckCheck(string $key, string $label, int $evaluated, ?array $row = null): array
    {
        return ['key' => $key, 'label' => $label, 'evaluated' => $evaluated, 'row' => $row];
    }

    /** Active inpatient stays past the GMLOS reference, for the unit with the most of them. */
    private function longStayCheck(): array
    {
        $units = $this->staysAgainstReference(['med_surg', 'step_down']);
        $evaluated = (int) $units->sum('evaluated');
        $worst = $units->sortByDesc('affected')->first();
        $affected = (int) ($worst->affected ?? 0);
        $label = 'Inpatient stays against the GMLOS reference';
        if ($affected === 0) {
            return $this->bottleneckCheck('long_stay', $label, $evaluated);
        }

        $excess = (float) $worst->excess_days;

        return $this->bottleneckCheck('long_stay', $label, $evaluated, [
            'type' => 'Stays Past the GMLOS Reference',
            'location' => $worst->unit_name,
            'count' => $affected,
            'countUnit' => 'patients',
            'measure' => DurationFormatter::minutes($excess * 24 * 60).' past the reference on average',
            'basis' => 'Current stays in the unit with the most stays past its GMLOS reference. The reason for each stay is not recorded here.',
            'observedAt' => null,
            'stressScore' => $affected >= 20 ? 3 : ($affected >= 8 ? 2 : 1),
            'impactScore' => round(min(95.0, 35.0 + $affected * 1.8 + $excess * 4), 1),
        ]);
    }

    /** Active ED stays past the ED reference. This is dwell time, not a boarding status. */
    private function edStayCheck(): array
    {
        $units = $this->staysAgainstReference(['ed']);
        $evaluated = (int) $units->sum('evaluated');
        $affected = (int) $units->sum('affected');
        $label = 'ED stays against the ED reference';
        if ($affected === 0) {
            return $this->bottleneckCheck('ed_stay', $label, $evaluated);
        }

        return $this->bottleneckCheck('ed_stay', $label, $evaluated, [
            'type' => 'ED Stays Past the Reference',
            'location' => 'Emergency Department',
            'count' => $affected,
            'countUnit' => 'patients',
            'measure' => null,
            'basis' => 'Current ED stays longer than the ED length-of-stay reference. Includes patients who are not waiting for an inpatient bed.',
            'observedAt' => null,
            'stressScore' => $affected >= 20 ? 3 : ($affected >= 8 ? 2 : 1),
            'impactScore' => round(min(70.0, 22.0 + $affected * 1.4), 1),
        ]);
    }

    /**
     * @param  list<string>  $unitTypes
     * @return Collection<int, object>
     */
    private function staysAgainstReference(array $unitTypes): Collection
    {
        if (! Schema::hasTable('prod.encounters') || ! Schema::hasTable('prod.units') || ! Schema::hasTable('prod.gmlos_references')) {
            return collect();
        }

        $stayDays = 'EXTRACT(EPOCH FROM (now() - en.admitted_at)) / 86400.0';

        return DB::table('prod.encounters as en')
            ->join('prod.units as u', function ($join): void {
                $join->on('u.unit_id', '=', 'en.unit_id')->where('u.is_deleted', false);
            })
            ->join('prod.gmlos_references as g', 'g.unit_type', '=', 'u.type')
            ->where('en.is_deleted', false)
            ->whereNull('en.discharged_at')
            ->whereNotNull('en.admitted_at')
            ->whereIn('u.type', $unitTypes)
            ->groupBy('u.name')
            ->orderBy('u.name')
            ->selectRaw("u.name as unit_name, count(*) as evaluated,
                count(*) filter (where {$stayDays} > g.gmlos_days) as affected,
                avg({$stayDays} - g.gmlos_days) filter (where {$stayDays} > g.gmlos_days) as excess_days")
            ->get();
    }

    /**
     * Scheduled gaps between consecutive cases in one room on one day. Schedule times
     * only: actual turnover and PACU handoff are not measured by this query.
     */
    private function orGapCheck(): array
    {
        $label = 'Scheduled gaps between OR cases';
        if (! Schema::hasTable('prod.or_cases')) {
            return $this->bottleneckCheck('or_gap', $label, 0);
        }

        $row = DB::query()
            ->fromSub(function ($query): void {
                $query->from('prod.or_cases')
                    ->where('is_deleted', false)
                    ->whereRaw('surgery_date between current_date - 30 and current_date')
                    ->whereNotNull('scheduled_start_time')
                    ->whereNotNull('scheduled_duration')
                    ->selectRaw('EXTRACT(EPOCH FROM (lead(scheduled_start_time) OVER (PARTITION BY room_id, surgery_date ORDER BY scheduled_start_time) - (scheduled_start_time + (scheduled_duration || \' minutes\')::interval))) / 60.0 as gap_min');
            }, 'gaps')
            ->whereNotNull('gap_min')
            ->selectRaw('count(*) as evaluated, count(*) filter (where gap_min > 30) as over_target, avg(gap_min) filter (where gap_min > 30) as avg_over')
            ->first();

        $evaluated = (int) ($row->evaluated ?? 0);
        $over = (int) ($row->over_target ?? 0);
        if ($over === 0) {
            return $this->bottleneckCheck('or_gap', $label, $evaluated);
        }

        return $this->bottleneckCheck('or_gap', $label, $evaluated, [
            'type' => 'Scheduled OR Gaps Over 30 Minutes',
            'location' => 'Surgical Services',
            'count' => $over,
            'countUnit' => 'scheduled gaps',
            'measure' => DurationFormatter::minutes((float) $row->avg_over).' average scheduled gap',
            'basis' => 'Scheduled time between consecutive cases in the same room over the last 30 days. Actual turnover is not measured here.',
            'observedAt' => null,
            'stressScore' => $over >= 40 ? 3 : ($over >= 15 ? 2 : 1),
            'impactScore' => round(min(90.0, 30.0 + $over * 0.6), 1),
        ]);
    }

    /** Beds out of service in each unit's latest census, for the unit type with the most. */
    private function blockedBedCheck(): array
    {
        $label = 'Blocked beds in the latest unit census';
        if (! Schema::hasTable('prod.census_snapshots') || ! Schema::hasTable('prod.units')) {
            return $this->bottleneckCheck('blocked_beds', $label, 0);
        }

        $types = DB::query()
            ->fromSub(function ($query): void {
                $query->from('prod.census_snapshots')
                    ->selectRaw('DISTINCT ON (unit_id) unit_id, blocked, captured_at')
                    ->orderByRaw('unit_id, captured_at DESC');
            }, 'latest')
            ->join('prod.units as u', function ($join): void {
                $join->on('u.unit_id', '=', 'latest.unit_id')->where('u.is_deleted', false);
            })
            ->groupBy('u.type')
            ->orderByRaw('sum(latest.blocked) DESC')
            ->selectRaw('u.type as unit_type, count(*) as evaluated, sum(latest.blocked) as blocked, min(latest.captured_at) as observed_at')
            ->get();

        $evaluated = (int) $types->sum('evaluated');
        $blocked = (int) ($types->first()->blocked ?? 0);
        if ($blocked === 0) {
            return $this->bottleneckCheck('blocked_beds', $label, $evaluated);
        }

        return $this->bottleneckCheck('blocked_beds', $label, $evaluated, [
            'type' => 'Blocked / Out-of-Service Beds',
            'location' => $this->unitTypeLabel((string) $types->first()->unit_type),
            'count' => $blocked,
            'countUnit' => 'beds',
            'measure' => null,
            'basis' => 'Blocked beds in the latest census for each unit of this type. Block reasons are not recorded here.',
            // The oldest snapshot in the sum, so a stale unit is not hidden by a fresh one.
            'observedAt' => Carbon::parse($types->first()->observed_at)->toIso8601String(),
            'stressScore' => $blocked >= 4 ? 3 : ($blocked >= 2 ? 2 : 1),
            'impactScore' => round(min(80.0, 25.0 + $blocked * 6), 1),
        ]);
    }

    private function urgentTransportCheck(): array
    {
        $label = 'Open transport requests';
        if (! Schema::hasTable('prod.transport_requests')) {
            return $this->bottleneckCheck('urgent_transport', $label, 0);
        }

        $row = DB::table('prod.transport_requests')
            ->where('is_deleted', false)
            ->whereNotIn('status', ['completed', 'canceled'])
            ->selectRaw("count(*) as evaluated, count(*) filter (where status = 'escalated' or priority in ('stat', 'urgent')) as urgent")
            ->first();

        $evaluated = (int) ($row->evaluated ?? 0);
        $urgent = (int) ($row->urgent ?? 0);
        if ($urgent === 0) {
            return $this->bottleneckCheck('urgent_transport', $label, $evaluated);
        }

        return $this->bottleneckCheck('urgent_transport', $label, $evaluated, [
            'type' => 'Urgent or Escalated Transports',
            'location' => 'Transport Operations',
            'count' => $urgent,
            'countUnit' => 'transport requests',
            'measure' => null,
            'basis' => "Open requests that are escalated, stat or urgent, out of {$evaluated} open. Priority does not by itself mean late.",
            'observedAt' => null,
            'stressScore' => $urgent >= 6 ? 3 : ($urgent >= 3 ? 2 : 1),
            'impactScore' => round(min(75.0, 28.0 + $urgent * 5), 1),
        ]);
    }

    /**
     * Human-readable label for a raw unit type code.
     */
    private function unitTypeLabel(string $type): string
    {
        return match ($type) {
            'med_surg' => 'Med-Surg Units',
            'step_down' => 'Step-Down',
            'icu' => 'ICU',
            'ed' => 'Emergency Department',
            default => ucfirst(str_replace('_', ' ', $type)),
        };
    }

    /**
     * Invented rows for demonstrations. No staffing or service-time feed is connected,
     * so callers must send them only in demo mode and label them as sample data.
     *
     * @return list<array<string, mixed>>
     */
    public function getSampleResourceUtilization(): array
    {
        return [
            [
                'resource' => 'EVS (Bed Turnover)',
                'peakTime' => '10 AM – 2 PM',
                'utilization' => 93,
                'target' => 75,
                'insight' => 'Shift non-urgent bed cleaning to off-peak hours',
                'staffingGap' => '-4 FTEs',
                'responseTime' => '42 mins avg',
                'completionRate' => '82%',
                'criticalAreas' => ['ED', 'ICU', 'Med-Surg'],
                'recommendations' => [
                    'Implement zone-based cleaning teams',
                    'Stagger shift starts to cover peaks',
                    'Add evening shift coverage',
                ],
            ],
            [
                'resource' => 'Transport Teams',
                'peakTime' => '11 AM – 3 PM',
                'utilization' => 87,
                'target' => 80,
                'insight' => 'Optimize discharge transport scheduling',
                'staffingGap' => '-2 FTEs',
                'responseTime' => '28 mins avg',
                'completionRate' => '88%',
                'criticalAreas' => ['Radiology', 'PACU', 'ED'],
                'recommendations' => [
                    'Implement predictive transport needs model',
                    'Cross-train support staff for transport',
                    'Optimize transport routes',
                ],
            ],
            [
                'resource' => 'Nursing (Discharges)',
                'peakTime' => '2 PM – 6 PM',
                'utilization' => 91,
                'target' => 85,
                'insight' => 'High discharge documentation workload',
                'staffingGap' => '-6 FTEs',
                'responseTime' => '3.2 hrs avg',
                'completionRate' => '76%',
                'criticalAreas' => ['Med-Surg', 'Telemetry', 'Observation'],
                'recommendations' => [
                    'Implement discharge nurse role',
                    'Streamline documentation requirements',
                    'Earlier discharge planning initiation',
                ],
            ],
            [
                'resource' => 'Pharmacy (Med Reconciliation)',
                'peakTime' => '1 PM – 5 PM',
                'utilization' => 95,
                'target' => 80,
                'insight' => 'Critical discharge medication delays',
                'staffingGap' => '-3 FTEs',
                'responseTime' => '2.8 hrs avg',
                'completionRate' => '72%',
                'criticalAreas' => ['Med-Surg', 'ED', 'Specialty Clinics'],
                'recommendations' => [
                    'Add evening pharmacist coverage',
                    'Implement med history technicians',
                    'Enhance EMR medication workflows',
                ],
            ],
            [
                'resource' => 'Care Management',
                'peakTime' => '9 AM – 1 PM',
                'utilization' => 88,
                'target' => 75,
                'insight' => 'Complex discharge planning delays',
                'staffingGap' => '-2 FTEs',
                'responseTime' => '24 hrs avg',
                'completionRate' => '84%',
                'criticalAreas' => ['ICU', 'Med-Surg', 'Rehab'],
                'recommendations' => [
                    'Earlier post-acute care planning',
                    'Enhance community partner network',
                    'Implement discharge planning rounds',
                ],
            ],
        ];
    }

    /**
     * Invented examples for demonstrations. No source records root causes, so callers
     * must send them only in demo mode and label them as sample data.
     *
     * @return list<array<string, mixed>>
     */
    public function getRootCauses(): array
    {
        $medSurgUnits = $this->hospital->unitsByType('med_surg');
        $stepDownUnits = $this->hospital->unitsByType('step_down');
        $medSurgName = $medSurgUnits[0]['short_name'] ?? 'Medical / Surgical';
        $stepDownAbbr = $stepDownUnits[0]['abbr'] ?? 'Step-Down';

        return [
            [
                'rank' => 1,
                'type' => 'Discharge Documentation Delays',
                'location' => $medSurgName,
                'impactedPatients' => 14,
                'impactDetails' => 'ICU Backlog (4), ED Boarding (8), Extended LOS (2)',
                'score' => 76.6,
                'avgDelay' => '4.2 hrs',
                'stressLevel' => 3,
                'weekTrend' => 12,
                'causes' => [
                    'Pharmacy staffing gap 1300-1700',
                    'Pending specialist sign-off (>2hrs)',
                    'Discharge summary documentation delays',
                ],
                'metrics' => [
                    'Pharmacy verification: 95% utilization',
                    'Care management workload: 88%',
                    'Discharge nurse ratio: 1:12',
                ],
            ],
            [
                'rank' => 2,
                'type' => 'OR to PACU Handoff',
                'location' => 'Surgical Services',
                'impactedPatients' => 11,
                'impactDetails' => 'PACU Holding (6), Recovery Delays (5)',
                'score' => 68.4,
                'avgDelay' => '42 mins',
                'stressLevel' => 3,
                'weekTrend' => 8,
                'causes' => [
                    'Shift change overlap 1445-1515',
                    'Complex post-op order sets >25 items',
                    'Missing critical care documentation',
                ],
                'metrics' => [
                    'PACU nurse ratio: 1:3',
                    'OR utilization: 92%',
                    'Handoff compliance: 76%',
                ],
            ],
            [
                'rank' => 3,
                'type' => 'ICU to Step-Down Transfer',
                'location' => 'ICU → '.$stepDownAbbr,
                'impactedPatients' => 8,
                'impactDetails' => 'PACU Holding (3 patients), OR Delays (4 cases)',
                'score' => 45.3,
                'avgDelay' => '5.1 hrs',
                'stressLevel' => 2,
                'weekTrend' => -5,
                'causes' => [
                    'Telemetry bed availability',
                    'Staffing ratios',
                    'Care team rounding timing',
                ],
            ],
            [
                'rank' => 4,
                'type' => 'ED to Inpatient Admission',
                'location' => 'ED → Med-Surg',
                'impactedPatients' => 12,
                'impactDetails' => 'Increased ED LOS, Ambulance Diversion Risk',
                'score' => 41.9,
                'avgDelay' => '4.8 hrs',
                'stressLevel' => 2,
                'weekTrend' => 15,
                'causes' => [
                    'Bed assignment delays',
                    'Transport team availability',
                    'Specialty consult timing',
                ],
            ],
            [
                'rank' => 5,
                'type' => 'Radiology TAT',
                'location' => 'CT/MRI',
                'impactedPatients' => 16,
                'impactDetails' => 'ED/Inpatient Discharge Delays',
                'score' => 38.7,
                'avgDelay' => '2.3 hrs',
                'stressLevel' => 2,
                'weekTrend' => -2,
                'causes' => [
                    'Equipment downtime',
                    'After-hours staffing',
                    'Order prioritization',
                ],
            ],
        ];
    }

    /**
     * Get recorded improvement opportunities.
     */
    public function getOpportunities(): array
    {
        if (! Schema::hasTable('prod.improvement_opportunities')) {
            return [];
        }

        return DB::table('prod.improvement_opportunities')
            ->where('is_deleted', false)
            ->orderByRaw("CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END")
            ->orderByDesc('estimated_impact')
            ->get(['title', 'description', 'department', 'priority', 'status'])
            ->map(fn ($o) => (array) $o)
            ->all();
    }

    /**
     * Get library resources data.
     */
    public function getLibraryResources(): array
    {
        if (! Schema::hasTable('prod.improvement_resources')) {
            return [];
        }

        return DB::table('prod.improvement_resources')
            ->where('is_deleted', false)
            ->orderBy('category')
            ->orderByDesc('date_added')
            ->get(['title', 'description', 'category', 'type', 'date_added'])
            ->map(fn ($r) => [
                'title' => $r->title,
                'description' => $r->description,
                'category' => $r->category,
                'type' => $r->type,
                'dateAdded' => $r->date_added,
            ])
            ->all();
    }

    /**
     * PDSA cycles, newest start first. The Active page is this list filtered by status.
     *
     * @return list<array<string, mixed>>
     */
    public function getPdsaCycles(?string $status = null): array
    {
        return PdsaCycle::with('unit')
            ->where('is_deleted', false)
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderByRaw('started_at DESC NULLS LAST')
            ->orderByDesc('pdsa_cycle_id')
            ->get()
            ->map(fn (PdsaCycle $cycle): array => $this->mapPdsaCycle($cycle))
            ->all();
    }

    /** @return array{total: int, planned: int, active: int, completed: int} */
    public function getPdsaCycleCounts(): array
    {
        $byStatus = PdsaCycle::where('is_deleted', false)
            ->selectRaw('status, count(*) as cycles')->groupBy('status')->pluck('cycles', 'status');

        return [
            'total' => (int) $byStatus->sum(),
            'planned' => (int) $byStatus->get('planned', 0),
            'active' => (int) $byStatus->get('active', 0),
            'completed' => (int) $byStatus->get('completed', 0),
        ];
    }

    /** @return array<string, mixed>|null */
    public function getPdsaCycle(string $id): ?array
    {
        // Anything longer overflows bigint and would raise a database error, not a 404.
        if (! ctype_digit($id) || strlen($id) > 18) {
            return null;
        }

        $cycle = PdsaCycle::with('unit')->where('is_deleted', false)->find((int) $id);

        return $cycle
            ? $this->mapPdsaCycle($cycle) + ['barriers' => $this->barriers(fn ($query) => $query->where('b.pdsa_cycle_id', $cycle->pdsa_cycle_id))]
            : null;
    }

    /** @return list<array<string, mixed>> */
    public function getOpenBarriers(): array
    {
        return $this->barriers(fn ($query) => $query->where('b.status', 'open')->limit(20));
    }

    /**
     * The only mapping of a cycle for the web pages. It returns recorded fields; a phase,
     * progress, measures and findings are not stored, so they are not sent.
     *
     * @return array<string, mixed>
     */
    private function mapPdsaCycle(PdsaCycle $cycle): array
    {
        return [
            'id' => $cycle->pdsa_cycle_id,
            'title' => $cycle->title,
            'status' => $cycle->status,
            // Seeded rows carry the seeder's name, which is not a person who owns the work.
            'owner' => strtolower((string) $cycle->owner) === 'seeder' ? null : ($cycle->owner ?: null),
            'unit' => $cycle->unit?->name,
            'objective' => $cycle->objective ?: null,
            'rationale' => $cycle->rationale ?: null,
            'prediction' => $cycle->prediction ?: null,
            'startedAt' => $cycle->started_at?->toIso8601String(),
            'completedAt' => $cycle->completed_at?->toIso8601String(),
            'targetDate' => $cycle->target_date?->format('Y-m-d'),
            'updatedAt' => $cycle->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @param  callable(Builder): mixed  $scope
     * @return list<array<string, mixed>>
     */
    private function barriers(callable $scope): array
    {
        return DB::table('prod.barriers as b')
            ->leftJoin('prod.units as u', 'u.unit_id', '=', 'b.unit_id')
            ->leftJoin('hosp_ref.ancillary_barrier_reasons as r', 'r.reason_code', '=', 'b.reason_code')
            ->where('b.is_deleted', false)
            ->tap($scope)
            ->orderByDesc('b.opened_at')
            ->get(['b.barrier_id', 'b.category', 'b.reason_code', 'b.description', 'b.owner', 'b.status', 'b.opened_at', 'u.name as unit_name', 'r.department', 'r.label as reason_label'])
            ->map(fn (object $barrier): array => [
                'barrierId' => (int) $barrier->barrier_id,
                'category' => $barrier->category,
                'reasonCode' => $barrier->reason_code,
                'label' => $barrier->reason_label ?? 'Operational barrier',
                'description' => $barrier->description,
                'owner' => $barrier->owner,
                'status' => $barrier->status,
                'unitLabel' => $barrier->unit_name,
                'department' => $barrier->department,
                'openedAt' => $barrier->opened_at ? Carbon::parse($barrier->opened_at)->toAtomString() : null,
            ])->all();
    }
}
