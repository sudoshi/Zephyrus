<?php

namespace App\Services\Rtdc;

use App\Services\Lab\AmReadiness\LabMorningReadinessService;
use App\Support\Hospital\HospitalManifest;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Builds the Service Huddle payload (inpatient roster + metric tiles) from the
 * live `prod` schema.
 *
 * prod.encounters holds the unit, bed, acuity tier and dates. It holds no name,
 * vital signs, service line or care team. The last two are simulated in demo mode
 * and listed in `simulatedFields`; identity and vital signs are never made up.
 *
 * Safe on empty tables: every accessor returns zeros / empty collections.
 */
class ServiceHuddleService
{
    /** ED is an arrival surface, not an inpatient ward roster. */
    private const EXCLUDED_UNIT_TYPE = 'ed';

    /** GMLOS fallback (days) per unit type when no live reference row exists. */
    private const DEFAULT_GMLOS = [
        'icu' => 5.8,
        'step_down' => 3.5,
        'med_surg' => 4.2,
    ];

    /** Demonstration service lines. */
    private const SERVICES = [
        'Cardiology', 'Nephrology', 'Neurology', 'Oncology',
        'Internal Medicine', 'Orthopedics', 'Pulmonology', 'General Surgery',
    ];

    private const CONSULTING_SERVICES = [
        'Infectious Disease', 'Pain Management', 'Psychiatry', 'Physical Therapy',
        'Occupational Therapy', 'Wound Care', 'Nutrition', 'Social Work',
    ];

    /**
     * Primary-team pool, sourced from the hospital manifest's care teams.
     *
     * @var list<string>
     */
    private array $primaryTeams;

    /**
     * Assigned-nurse pool, sourced from the hospital manifest's nurse roster.
     *
     * @var list<string>
     */
    private array $nurses;

    public function __construct(
        HospitalManifest $manifest,
        private readonly LabMorningReadinessService $amReadiness,
    ) {
        $teams = array_values($manifest->careTeamNames());
        $nurses = array_values($manifest->nurseNames());

        // Defensive fallbacks keep the deterministic modulo indexing safe even
        // if a manifest ever ships an empty roster (every accessor stays total).
        $this->primaryTeams = $teams !== [] ? $teams : ['Hospitalist Medicine Service'];
        $this->nurses = $nurses !== [] ? $nurses : ['Charge Nurse, RN'];
    }

    /**
     * Full Service Huddle payload.
     *
     * @return array{
     *     patients: list<array<string,mixed>>,
     *     simulatedFields: list<string>,
     *     metrics: array<string,array<string,int>>,
     *     amReadinessForecast: array<string,mixed>
     * }
     */
    public function build(): array
    {
        $gmlos = $this->gmlosByUnitType();
        $rows = $this->activeInpatientEncounters();

        $patients = [];
        $critical = 0;
        $guarded = 0;
        $stable = 0;
        $isolationCapable = 0;
        $higherCareUnit = 0;

        foreach ($rows as $row) {
            $patient = $this->buildPatient($row, $gmlos);
            $patients[] = $patient;

            match ($patient['status']) {
                'Critical' => $critical++,
                'Guarded' => $guarded++,
                default => $stable++,
            };

            if (! empty($row->isolation_capable)) {
                $isolationCapable++;
            }
            if (in_array((string) $row->unit_type, ['icu', 'step_down'], true)) {
                $higherCareUnit++;
            }
        }

        $total = count($patients);

        return [
            'patients' => $patients,
            'simulatedFields' => config('demo.enabled') ? ['service line', 'care team'] : [],
            'metrics' => [
                'unitMetrics' => $this->unitMetrics($total),
                'careSetting' => [
                    'higherCareUnit' => $higherCareUnit,
                    'isolationCapableBed' => $isolationCapable,
                ],
                'acuityStatus' => [
                    'critical' => $critical,
                    'guarded' => $guarded,
                    'stable' => $stable,
                    'total' => $total,
                ],
            ],
            // A distinct, opt-in-labeled PLANNING FORECAST for morning rounds
            // (P4-2). It is a house-wide aggregate the page renders separately
            // from the observed roster; it never mutates a patient's observed
            // status, readiness, or discharge plan.
            'amReadinessForecast' => $this->amReadiness->huddleSummary(),
        ];
    }

    // -----------------------------------------------------------------------
    // Source queries
    // -----------------------------------------------------------------------

    /**
     * Active inpatient encounters (ED excluded) with unit + bed context, in a
     * stable order (unit, then bed label) so the roster groups by ward.
     *
     * @return list<object>
     */
    private function activeInpatientEncounters(): array
    {
        return DB::select(
            "SELECT
                e.encounter_id, e.patient_ref, e.unit_id, e.bed_id,
                e.admitted_at, e.expected_discharge_date, e.acuity_tier,
                u.name AS unit_name, u.type AS unit_type,
                b.label AS bed_label, b.isolation_capable
             FROM prod.encounters e
             JOIN prod.units u ON u.unit_id = e.unit_id
             LEFT JOIN prod.beds b ON b.bed_id = e.bed_id
             WHERE e.status = 'active'
               AND e.is_deleted = false
               AND u.is_deleted = false
               AND u.type <> ?
             ORDER BY u.name ASC, b.label ASC NULLS LAST, e.encounter_id ASC",
            [self::EXCLUDED_UNIT_TYPE]
        );
    }

    /**
     * GMLOS (days) keyed by unit type, falling back to sane defaults so an
     * empty reference table never produces null discharge dates.
     *
     * @return array<string,float>
     */
    private function gmlosByUnitType(): array
    {
        $byType = self::DEFAULT_GMLOS;

        foreach (DB::table('prod.gmlos_references')->get(['unit_type', 'gmlos_days']) as $ref) {
            $byType[(string) $ref->unit_type] = (float) $ref->gmlos_days;
        }

        return $byType;
    }

    /**
     * Count of pending, non-deleted bed requests (house-wide incoming demand).
     */
    private function pendingAdmissions(): int
    {
        return (int) DB::table('prod.bed_requests')
            ->where('status', 'pending')
            ->where('is_deleted', false)
            ->count();
    }

    /**
     * Active encounters with an expected discharge of today (house-wide).
     */
    private function expectedDischargesToday(): int
    {
        return (int) DB::table('prod.encounters')
            ->where('status', 'active')
            ->where('is_deleted', false)
            ->whereDate('expected_discharge_date', Carbon::today())
            ->count();
    }

    // -----------------------------------------------------------------------
    // Patient roster row
    // -----------------------------------------------------------------------

    /**
     * @param  array<string,float>  $gmlos
     * @return array<string,mixed>
     */
    private function buildPatient(object $row, array $gmlos): array
    {
        $id = (int) $row->encounter_id;
        $seed = abs(crc32((string) ($row->patient_ref ?? $id)));

        $admit = $row->admitted_at ? Carbon::parse($row->admitted_at) : null;
        $los = (float) ($gmlos[(string) $row->unit_type] ?? 4.0);

        // Recorded expected discharge, else admission + typical stay (at least a
        // day). Neither exists for an encounter without an admission time.
        $estDischarge = $row->expected_discharge_date
            ? Carbon::parse($row->expected_discharge_date)->endOfDay()
            : $admit?->copy()->addDays(max(1, (int) ceil($los)));

        $simulate = (bool) config('demo.enabled');

        return [
            'id' => $id,
            'label' => "Encounter {$id}",
            'room' => $row->bed_label ? (string) $row->bed_label : 'Unassigned',
            'admitDate' => $admit?->toIso8601String(),
            'unit' => (string) $row->unit_name,
            'acuityTier' => (int) $row->acuity_tier,
            'status' => $this->statusForTier((int) $row->acuity_tier),
            'service' => $simulate ? self::SERVICES[$seed % count(self::SERVICES)] : null,
            'primaryTeam' => $simulate ? $this->primaryTeams[$seed % count($this->primaryTeams)] : null,
            'consultingServices' => $simulate ? $this->consultingServices($seed) : null,
            'assignedNurse' => $simulate ? $this->nurses[$seed % count($this->nurses)] : null,
            'dischargePlan' => $estDischarge === null ? null : [
                'estimatedDischargeDate' => $estDischarge->toIso8601String(),
                'basis' => $row->expected_discharge_date ? 'recorded' : 'typical stay',
            ],
        ];
    }

    /**
     * Workload band for an acuity tier. Tier 4 is the heaviest, as AcuityService
     * weights it.
     */
    private function statusForTier(int $tier): string
    {
        return match (max(1, min(4, $tier))) {
            4 => 'Critical',
            3 => 'Guarded',
            default => 'Stable',
        };
    }

    /**
     * 1–3 distinct consulting services, stable per seed.
     *
     * @return list<string>
     */
    private function consultingServices(int $seed): array
    {
        $count = 1 + ($seed % 3);
        $services = [];
        $n = count(self::CONSULTING_SERVICES);
        for ($i = 0; $i < $count; $i++) {
            $service = self::CONSULTING_SERVICES[($seed + $i * 3) % $n];
            if (! in_array($service, $services, true)) {
                $services[] = $service;
            }
        }

        return $services;
    }

    // -----------------------------------------------------------------------
    // Metric tiles
    // -----------------------------------------------------------------------

    /**
     * @return array{occupancy:int,availableBeds:int,pendingAdmissions:int,expectedDischarges:int}
     */
    private function unitMetrics(int $rosterTotal): array
    {
        $staffedBeds = (int) DB::table('prod.units')
            ->where('is_deleted', false)
            ->where('type', '<>', self::EXCLUDED_UNIT_TYPE)
            ->sum('staffed_bed_count');

        $occupancy = $staffedBeds > 0
            ? (int) round($rosterTotal / $staffedBeds * 100)
            : 0;

        return [
            'occupancy' => min(100, $occupancy),
            'availableBeds' => max(0, $staffedBeds - $rosterTotal),
            'pendingAdmissions' => $this->pendingAdmissions(),
            'expectedDischarges' => $this->expectedDischargesToday(),
        ];
    }
}
