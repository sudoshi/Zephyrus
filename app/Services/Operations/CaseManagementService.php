<?php

namespace App\Services\Operations;

use App\Services\Lab\AnatomicPathologyService;
use App\Services\Lab\BloodBankReadinessService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the Case Management (simulated OR board) payload from the `prod`
 * schema, consumed by resources/js/Pages/Operations/CaseManagement.jsx plus the
 * CaseTracker / CareJourneyCard components.
 *
 * Returned keys:
 *  - mockProcedures : list of procedure rows (the active OR board)
 *  - specialties    : map<displayName, {color,count,onTime,delayed}>
 *  - locations      : map<name, {total,inUse}>
 *  - stats          : {totalPatients,inProgress,delayed,completed,preOp}
 *  - operatingDay   : the seeded day being projected, or null
 *  - source         : freshness + synthetic flag (PerioperativeBoardSource)
 *
 * Sources: prod.or_cases, prod.or_logs, prod.services, prod.providers,
 * prod.rooms, prod.locations, prod.case_statuses, prod.case_types.
 *
 * Design notes:
 *  - Deterministic and safe on empty tables (returns empty board, never throws).
 *  - The seeded dataset is historical, so the most recent surgery_date is
 *    treated as the active operating day and replayed against the time of day
 *    by PerioperativeClock. Phase, status, delay and progress come from each
 *    case's recorded room times at that clock, by the same rule Room Status
 *    uses. The clock is simulated, which is why `source.synthetic` is true.
 *  - All queries respect soft deletes (is_deleted = false).
 *  - The CaseTracker badge / service-line colors key on a small fixed palette
 *    (blue/green/pink/red/yellow) and on literal specialty strings; we reuse
 *    that exact vocabulary so the rendered board is visually identical.
 */
class CaseManagementService
{
    /**
     * Stable color assignment for the service-line status panel, drawn from the
     * same palette the mock used. Real services map onto these slots; any extra
     * service falls through to 'yellow' (the mock's catch-all).
     *
     * @var array<string,string>
     */
    private const SERVICE_COLORS = [
        'General Surgery' => 'blue',
        'Orthopedics' => 'green',
        'Cardiology' => 'red',
        'Neurosurgery' => 'pink',
        'OB/GYN' => 'pink',
        'OBGYN' => 'pink',
        'Cardiac' => 'red',
        'Cath Lab' => 'yellow',
    ];

    /** Board phase buckets the UI filters on. */
    private const PHASE_PREOP = PerioperativeClock::PHASE_PREOP;

    private const PHASE_PROCEDURE = PerioperativeClock::PHASE_PROCEDURE;

    private const PHASE_RECOVERY = PerioperativeClock::PHASE_RECOVERY;

    public function __construct(
        private readonly BloodBankReadinessService $bloodBank,
        private readonly AnatomicPathologyService $pathology,
        private readonly PerioperativeBoardSource $source,
        private readonly PerioperativeClock $clock,
    ) {}

    /** @return array<string,mixed> */
    public function getData(): array
    {
        $anchor = $this->activeDate();

        if ($anchor === null) {
            return [
                'mockProcedures' => [],
                'specialties' => [],
                'locations' => [],
                'stats' => [
                    'totalPatients' => 0,
                    'inProgress' => 0,
                    'delayed' => 0,
                    'completed' => 0,
                    'preOp' => 0,
                ],
                'operatingDay' => null,
                'source' => $this->source->forOperatingDay(null),
            ];
        }

        $procedures = $this->procedures($anchor);
        $gates = $this->bloodBank->forCases(array_column($procedures, 'id'));
        $activeProcedureCaseIds = array_column(array_filter(
            $procedures,
            fn (array $procedure): bool => $procedure['phase'] === self::PHASE_PROCEDURE,
        ), 'id');
        $frozenTimers = $this->pathology->frozenTimersForCases(array_column($procedures, 'id'), $activeProcedureCaseIds);
        $procedures = array_map(fn (array $procedure): array => [
            ...$procedure,
            'bloodBankGate' => $gates->get($procedure['id']),
            'frozenSectionTimer' => $frozenTimers->get($procedure['id']),
        ], $procedures);

        return [
            'mockProcedures' => $procedures,
            'specialties' => $this->specialties($procedures),
            'locations' => $this->locations($anchor, $procedures),
            'stats' => $this->stats($procedures),
            'operatingDay' => $anchor,
            'source' => $this->source->forOperatingDay($anchor),
        ];
    }

    /**
     * Most recent operating day present in the data, or null when empty.
     */
    private function activeDate(): ?string
    {
        return $this->bloodBank->activeOperatingDate();
    }

    /**
     * The active OR board: every case on the anchor day, joined to its lookups,
     * with its state at the shared perioperative clock.
     *
     * @return list<array<string,mixed>>
     */
    private function procedures(string $anchor): array
    {
        $rows = DB::select(
            'SELECT oc.case_id,
                    oc.patient_id,
                    oc.scheduled_start_time,
                    oc.scheduled_duration,
                    oc.journey_progress,
                    sv.name  AS service,
                    p.name   AS surgeon,
                    p.type   AS surgeon_type,
                    r.name   AS room,
                    l.name   AS location,
                    ct.name  AS case_type,
                    log.primary_procedure   AS primary_procedure,
                    log.or_in_time           AS or_in_time,
                    log.or_out_time          AS or_out_time,
                    log.procedure_start_time AS procedure_start_time,
                    log.procedure_end_time   AS procedure_end_time
             FROM prod.or_cases oc
             JOIN prod.services sv      ON sv.service_id  = oc.case_service_id
             JOIN prod.providers p      ON p.provider_id  = oc.primary_surgeon_id
             JOIN prod.rooms r          ON r.room_id      = oc.room_id
             JOIN prod.locations l      ON l.location_id  = oc.location_id
             JOIN prod.case_types ct    ON ct.case_type_id = oc.case_type_id
             LEFT JOIN prod.or_logs log ON log.case_id = oc.case_id AND log.is_deleted = false
             LEFT JOIN prod.case_statuses cs ON cs.status_id = oc.status_id
             WHERE oc.is_deleted = false
               AND oc.surgery_date = ?
               AND (cs.code IS NULL OR cs.code <> ?)
             ORDER BY oc.scheduled_start_time ASC, oc.case_id ASC',
            // A cancelled case is not one of today's cases on this board.
            [$anchor, PerioperativeClock::CANCELLED_STATUS_CODE]
        );

        // The same clock and case-state rule as Room Status, so the two boards
        // agree on which rooms are in use and which cases are running late.
        $rows = $this->clock->replay($rows)->all();
        $clock = $this->clock->forDay(Carbon::now(), Carbon::parse($anchor)->startOfDay(), collect($rows));

        $procedures = [];

        foreach ($rows as $r) {
            $caseId = (int) $r->case_id;
            $service = (string) $r->service;
            $duration = max(1, (int) $r->scheduled_duration);
            $startTime = $r->scheduled_start_time
                ? Carbon::parse($r->scheduled_start_time)->format('H:i')
                : '07:30';

            $state = $this->clock->stateOf($r, $clock);
            $phase = $state['phase'];
            $isDelayed = $state['delayed'];
            $status = $this->statusForPhase($phase, $isDelayed);
            $resourceStatus = $isDelayed ? 'Delayed' : 'On Time';
            $journey = $state['progress'];

            $type = (string) ($r->primary_procedure !== null && $r->primary_procedure !== ''
                ? $r->primary_procedure
                : $r->case_type);
            $surgeon = (string) $r->surgeon;
            $room = (string) $r->room;

            $procedures[] = [
                'id' => $caseId,
                // The case number identifies the row without exposing the source
                // patient id or inventing a name a reader could mistake for one.
                'patient' => "Case {$caseId}",
                'type' => $type,
                'specialty' => $service,
                'status' => $status,
                'phase' => $phase,
                'location' => $room,
                'startTime' => $startTime,
                'expectedDuration' => $duration,
                'provider' => $surgeon,
                'resourceStatus' => $resourceStatus,
                'journey' => $journey,
                // prod.case_staff is not populated: name only the recorded surgeon.
                'staff' => [['name' => $surgeon, 'role' => 'Surgeon']],
                'resources' => [['name' => $room, 'status' => $isDelayed ? 'delayed' : 'onTime']],
            ];
        }

        return $procedures;
    }

    /**
     * Map a board phase (+ delay flag) to the case status label the table /
     * modal display.
     */
    private function statusForPhase(string $phase, bool $isDelayed): string
    {
        if ($isDelayed) {
            return 'Delayed';
        }

        return match ($phase) {
            self::PHASE_RECOVERY => 'Completed',
            self::PHASE_PROCEDURE => 'In Progress',
            default => 'Pre-Op',
        };
    }

    /**
     * Service-line status: per-service counts on the active board with on-time /
     * delayed split and a stable display color.
     *
     * @param  list<array<string,mixed>>  $procedures
     * @return array<string,array{color:string,count:int,onTime:int,delayed:int}>
     */
    private function specialties(array $procedures): array
    {
        $byService = [];

        foreach ($procedures as $proc) {
            $name = (string) $proc['specialty'];
            if (! isset($byService[$name])) {
                $byService[$name] = ['color' => $this->colorFor($name), 'count' => 0, 'onTime' => 0, 'delayed' => 0];
            }
            $byService[$name]['count']++;
            if (($proc['resourceStatus'] ?? 'On Time') === 'Delayed') {
                $byService[$name]['delayed']++;
            } else {
                $byService[$name]['onTime']++;
            }
        }

        return $byService;
    }

    private function colorFor(string $service): string
    {
        return self::SERVICE_COLORS[$service] ?? 'yellow';
    }

    /**
     * Resource (room) status by location: total rooms vs rooms in use on the
     * active board. Total comes from the live room roster; inUse from cases that
     * are actively occupying a room (Procedure phase) on the anchor day.
     *
     * @param  list<array<string,mixed>>  $procedures
     * @return array<string,array{total:int,inUse:int}>
     */
    private function locations(string $anchor, array $procedures): array
    {
        $rooms = DB::select(
            'SELECT l.name AS location, COUNT(DISTINCT r.room_id) AS total
             FROM prod.rooms r
             JOIN prod.locations l ON l.location_id = r.location_id
             WHERE r.is_deleted = false
               AND l.is_deleted = false
             GROUP BY l.name
             ORDER BY l.name'
        );

        // In-use = rooms currently hosting an active (Procedure-phase) case.
        $caseLocations = DB::select(
            'SELECT l.name AS location, oc.room_id, r.name AS room
             FROM prod.or_cases oc
             JOIN prod.rooms r     ON r.room_id = oc.room_id
             JOIN prod.locations l ON l.location_id = oc.location_id
             WHERE oc.is_deleted = false
               AND oc.surgery_date = ?',
            [$anchor]
        );

        // Map active rooms (Procedure phase) by their case id for accurate inUse.
        $activeRoomNames = [];
        foreach ($procedures as $proc) {
            if (($proc['phase'] ?? null) === self::PHASE_PROCEDURE) {
                $activeRoomNames[(string) $proc['location']] = true;
            }
        }

        $inUseByLocation = [];
        foreach ($caseLocations as $cl) {
            $loc = (string) $cl->location;
            if (isset($activeRoomNames[(string) $cl->room])) {
                $inUseByLocation[$loc][(int) $cl->room_id] = true;
            }
        }

        $locations = [];
        foreach ($rooms as $r) {
            $loc = (string) $r->location;
            $total = (int) $r->total;
            $inUse = isset($inUseByLocation[$loc]) ? count($inUseByLocation[$loc]) : 0;
            $locations[$loc] = [
                'total' => $total,
                'inUse' => min($inUse, $total),
            ];
        }

        return $locations;
    }

    /**
     * Top-line board counts.
     *
     * @param  list<array<string,mixed>>  $procedures
     * @return array{totalPatients:int,inProgress:int,delayed:int,completed:int,preOp:int}
     */
    private function stats(array $procedures): array
    {
        $total = count($procedures);
        $inProgress = 0;
        $delayed = 0;
        $completed = 0;
        $preOp = 0;

        foreach ($procedures as $proc) {
            $status = (string) ($proc['status'] ?? '');
            switch ($status) {
                case 'In Progress':
                    $inProgress++;
                    break;
                case 'Delayed':
                    $delayed++;
                    break;
                case 'Completed':
                    $completed++;
                    break;
                case 'Pre-Op':
                case 'In Queue':
                    $preOp++;
                    break;
            }
        }

        return [
            'totalPatients' => $total,
            'inProgress' => $inProgress,
            'delayed' => $delayed,
            'completed' => $completed,
            'preOp' => $preOp,
        ];
    }
}
