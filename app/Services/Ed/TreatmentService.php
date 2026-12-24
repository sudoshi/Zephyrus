<?php

declare(strict_types=1);

namespace App\Services\Ed;

use App\Services\Ancillary\AncillaryReadinessService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Builds the ED Treatment board payload from the live `prod` schema.
 *
 * The treatment cohort is every ED patient who has been seen by a provider
 * (provider_seen_at set) but has not yet departed (departed_at null). For each
 * such visit we surface elapsed-in-treatment and disposition status. No source
 * records the treatment room, chief complaint, care team or pending orders:
 * they are null, or simulated in demo mode and named in `simulatedFields`.
 *
 * Deterministic and safe on empty tables (returns zeros / empty arrays, never
 * throws). Query idioms mirror App\Services\Dashboard\EdDashboardService.
 *
 * Returns:
 *   kpis      — headline tiles (inTreatment, awaitingDisposition, boarding,
 *               medianTreatmentTime) each with a label + trend hint.
 *   board     — one row per in-treatment visit (sorted by acuity then dwell).
 *   acuityMix — ESI distribution of the treatment cohort (chart series).
 *   meta      — generatedAt + cohort size for the frontend.
 */
class TreatmentService
{
    public function __construct(
        private readonly AncillaryReadinessService $readiness,
        private readonly SimulatedEdDetail $simulated,
    ) {}

    /** ED unit identifier (prod.units: "Emergency Department", type 'ed'). */
    private const ED_UNIT_ID = 1;

    /**
     * Assemble the full Treatment board payload.
     *
     * @return array{
     *     kpis: array<string,array{value:int|null,label:string,trend:string,context:string}>,
     *     board: list<array<string,mixed>>,
     *     acuityMix: list<array{esi:string,label:string,count:int}>,
     *     simulatedFields: list<string>,
     *     meta: array{generatedAt:string,cohortSize:int}
     * }
     */
    public function build(): array
    {
        $now = Carbon::now();

        $rows = $this->treatmentCohort($now);
        $imagingByVisit = $this->readiness->imagingForEdVisits(
            $rows->pluck('ed_visit_id')->map(fn (mixed $id): int => (int) $id)->all(),
            'ed',
        );
        $labByVisit = $this->readiness->laboratoryForEdVisits(
            $rows->pluck('ed_visit_id')->map(fn (mixed $id): int => (int) $id)->all(),
            'ed',
        );
        $medicationByVisit = $this->readiness->medicationForEdVisits(
            $rows->pluck('ed_visit_id')->map(fn (mixed $id): int => (int) $id)->all(),
            'ed',
        );
        $board = $this->board($rows, $now, $imagingByVisit, $labByVisit, $medicationByVisit);
        $kpis = $this->kpis($board);
        $acuityMix = $this->acuityMix($board);

        return [
            'kpis' => $kpis,
            'board' => $board,
            'acuityMix' => $acuityMix,
            'simulatedFields' => $this->simulated->label(['room', 'chief complaint', 'care team', 'pending orders']),
            'meta' => [
                'generatedAt' => $now->toIso8601String(),
                'cohortSize' => count($board),
            ],
        ];
    }

    // -----------------------------------------------------------------------
    // Cohort query
    // -----------------------------------------------------------------------

    /**
     * Visits in active treatment: provider has been seen, patient not departed.
     *
     * Sorted by acuity (ESI ascending, nulls last) then longest dwell first so
     * the most urgent / longest-waiting patients surface at the top of the board.
     *
     * @return Collection<int,object>
     */
    private function treatmentCohort(Carbon $now)
    {
        // NB: ed_visits are NOT filtered by unit_id — the seed assigns a spread
        // of unit_ids (and many nulls) to ED arrivals, mirroring how
        // App\Services\Dashboard\EdDashboardService scopes the ED cohort by the
        // disposition/timestamp lifecycle rather than by unit.
        return DB::table('prod.ed_visits')
            ->where('is_deleted', false)
            ->where('arrived_at', '<=', $now)
            ->whereNotNull('provider_seen_at')
            ->whereNull('departed_at')
            ->orderByRaw('CASE WHEN esi_level IS NULL THEN 9 ELSE esi_level END ASC')
            ->orderBy('provider_seen_at', 'asc')
            ->get([
                'ed_visit_id',
                'patient_ref',
                'esi_level',
                'arrived_at',
                'provider_seen_at',
                'disposition',
                'admit_decision_at',
                'bed_assigned_at',
            ]);
    }

    // -----------------------------------------------------------------------
    // Board rows (live timestamps)
    // -----------------------------------------------------------------------

    /**
     * Map each cohort row to a board entry. Elapsed values are clamped to >= 0
     * (seeded data straddles wall-clock now, so a provider_seen_at can be in the
     * future for not-yet-"happened" rows — clamp keeps the demo sane).
     *
     * @param  Collection<int,object>  $rows
     * @return list<array<string,mixed>>
     */
    private function board($rows, Carbon $now, Collection $imagingByVisit, Collection $labByVisit, Collection $medicationByVisit): array
    {
        $board = [];

        foreach ($rows as $row) {
            $id = (int) $row->ed_visit_id;
            $esi = $row->esi_level === null ? null : max(1, min(5, (int) $row->esi_level));

            $arrived = Carbon::parse($row->arrived_at);
            $seen = Carbon::parse($row->provider_seen_at);

            $treatmentMinutes = max(0, (int) round($seen->diffInMinutes($now, false)));
            $totalLosMinutes = max(0, (int) round($arrived->diffInMinutes($now, false)));

            // Dwell since the disposition decision — the "decided but still
            // here" clock that actually drives boarding escalation. Null until
            // a decision exists.
            $dispositionMinutes = $row->admit_decision_at !== null
                ? max(0, (int) round(Carbon::parse($row->admit_decision_at)->diffInMinutes($now, false)))
                : null;

            [$status, $statusTone] = $this->statusFor($row);

            $board[] = [
                'id' => 'V'.str_pad((string) $id, 4, '0', STR_PAD_LEFT),
                'edVisitId' => $id,
                // P8 WS-4b — carry the raw patient_ref so the cockpit drill can
                // derive the A2P context token (ptok) for a bed → patient descent.
                'patientRef' => $row->patient_ref,
                'room' => $this->simulated->treatmentRoom($id, $esi),
                'chiefComplaint' => $this->simulated->complaint($id, $esi),
                'esiLevel' => $esi,
                'treatmentMinutes' => $treatmentMinutes,
                'losMinutes' => $totalLosMinutes,
                'dispositionMinutes' => $dispositionMinutes,
                'status' => $status,
                'statusTone' => $statusTone,
                'provider' => $this->simulated->provider($id),
                'nurse' => $this->simulated->nurse($id),
                'pendingOrders' => $this->simulated->pendingOrders($id, $status),
                'imaging' => $imagingByVisit->get($id),
                'lab' => $labByVisit->get($id),
                'medication' => $medicationByVisit->get($id),
            ];
        }

        return $board;
    }

    /**
     * Disposition status + a status tone token the frontend maps to a
     * healthcare-* color. Boarding (admitted, no bed) is the worst case.
     *
     * @return array{0:string,1:string} [label, tone]
     */
    private function statusFor(object $row): array
    {
        $disposition = $row->disposition;

        if ($disposition === 'admitted' && $row->bed_assigned_at === null) {
            return ['Boarding', 'critical'];
        }
        if ($disposition === 'admitted') {
            return ['Admitted', 'info'];
        }
        if ($disposition === 'transfer') {
            return ['Transfer Pending', 'warning'];
        }
        if ($disposition === 'discharged') {
            return ['Discharge Ready', 'success'];
        }
        if ($row->admit_decision_at !== null) {
            return ['Admit Decision', 'warning'];
        }

        return ['In Treatment', 'info'];
    }

    // -----------------------------------------------------------------------
    // KPIs
    // -----------------------------------------------------------------------

    /**
     * Headline tiles computed from the board. Trend hints are derived from the
     * counts themselves (deterministic), not historical comparison.
     *
     * @param  list<array<string,mixed>>  $board
     * @return array<string,array{value:int|null,label:string,trend:string,context:string}>
     */
    private function kpis(array $board): array
    {
        $inTreatment = count($board);

        $awaitingDisposition = 0;
        $boarding = 0;
        $times = [];

        foreach ($board as $entry) {
            $times[] = (int) $entry['treatmentMinutes'];

            if ($entry['status'] === 'In Treatment') {
                $awaitingDisposition++;
            }
            if ($entry['status'] === 'Boarding') {
                $boarding++;
            }
        }

        $median = $this->median($times);

        return [
            'inTreatment' => [
                'value' => $inTreatment,
                'label' => 'In Treatment',
                'trend' => $inTreatment > 0 ? 'up' : 'flat',
                'context' => 'Patients with a provider, not yet departed',
            ],
            'awaitingDisposition' => [
                'value' => $awaitingDisposition,
                'label' => 'Awaiting Disposition',
                'trend' => $awaitingDisposition > 0 ? 'down' : 'flat',
                'context' => 'Seen, no disposition decision yet',
            ],
            'boarding' => [
                'value' => $boarding,
                'label' => 'Boarding',
                'trend' => $boarding > 0 ? 'down' : 'flat',
                'context' => 'Admitted, awaiting inpatient bed',
            ],
            'medianTreatmentTime' => [
                'value' => $median,
                'label' => 'Median Treatment Time',
                'trend' => match (true) {
                    $median === null => 'flat',
                    $median > 120 => 'down',
                    default => 'up',
                },
                'context' => 'Minutes since provider first seen',
            ],
        ];
    }

    /**
     * Integer median of a list, null when nothing was observed.
     *
     * @param  list<int>  $values
     */
    private function median(array $values): ?int
    {
        if ($values === []) {
            return null;
        }

        sort($values);
        $count = count($values);
        $mid = intdiv($count, 2);

        if ($count % 2 === 1) {
            return (int) $values[$mid];
        }

        return (int) round(($values[$mid - 1] + $values[$mid]) / 2);
    }

    // -----------------------------------------------------------------------
    // Acuity mix (chart series)
    // -----------------------------------------------------------------------

    /**
     * ESI distribution of the treatment cohort for the acuity chart. Always
     * returns all five bands (zero-filled) so the chart axis is stable.
     *
     * @param  list<array<string,mixed>>  $board
     * @return list<array{esi:string,label:string,count:int}>
     */
    private function acuityMix(array $board): array
    {
        $labels = [
            1 => 'ESI 1 — Resuscitation',
            2 => 'ESI 2 — Emergent',
            3 => 'ESI 3 — Urgent',
            4 => 'ESI 4 — Less Urgent',
            5 => 'ESI 5 — Non-Urgent',
        ];

        $counts = array_fill(1, 5, 0);
        $withoutEsi = 0;
        foreach ($board as $entry) {
            if ($entry['esiLevel'] === null) {
                $withoutEsi++;
            } else {
                $counts[$entry['esiLevel']]++;
            }
        }

        $out = [];
        foreach ($labels as $esi => $label) {
            $out[] = [
                'esi' => 'ESI '.$esi,
                'label' => $label,
                'count' => $counts[$esi],
            ];
        }

        if ($withoutEsi > 0) {
            $out[] = ['esi' => 'No ESI', 'label' => 'No ESI recorded', 'count' => $withoutEsi];
        }

        return $out;
    }
}
