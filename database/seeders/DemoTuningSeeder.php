<?php

namespace Database\Seeders;

use App\Services\Demo\DistributionSampler;
use App\Services\Demo\FacilityTime;
use App\Services\Demo\OperationalDemoDataService;
use App\Support\Hospital\HospitalManifest;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Demo tuning — nudges the seeded `prod` schema into the compelling, plausible *live* state the
 * Summit Healthcare mobile demo needs, on top of whatever the base seeders produced:
 *
 *   1. ED bay assignments from current treatment visits.
 *   2. Reconcile stray active encounters (occupied beds == active encounters, per unit).
 *   3. ~85% inpatient occupancy (mark beds occupied + create matching active encounters).
 *   4. Near-now transport / EVS / staffing SLAs (so nothing reads days-overdue).
 *   5. Today's staffing plans with realistic gaps (MICU critical, SICU/6E/7E gap).
 *   6. Varied OR surgeons across the anchor day (so the live board isn't one surgeon).
 *
 * Idempotent and safe to re-run: occupancy/reconcile are no-ops once at target, and the
 * generated encounters are tagged `created_by='demo-tuning'`. Runs last in DatabaseSeeder.
 * Assumes Postgres (uses gen_random_uuid / interval math). PostgreSQL-only demo.
 */
class DemoTuningSeeder extends Seeder
{
    // Per-unit-type occupancy target: ICUs run hotter than med/surg — a flat number across
    // every type reads as a global target, not a real house. Each value sits inside its
    // config('hospital.plausibility_targets.occupancy_by_unit_type') band; populateOccupancy()
    // only fills UP, so med/surg settles near ~85% while ICU and step-down are pulled higher.
    private const OCCUPANCY_TARGET = ['icu' => 0.92, 'step_down' => 0.86, 'med_surg' => 0.84];

    /** Acuity mix by unit type: [tier => weight]. ICUs skew high, med/surg low. */
    private const ACUITY = [
        'icu' => [2 => 1, 3 => 4, 4 => 5],
        'step_down' => [2 => 3, 3 => 5, 4 => 2],
        'med_surg' => [1 => 3, 2 => 5, 3 => 2],
    ];

    public function run(): void
    {
        $this->clampTemporalLeaks();
        $this->dischargeOrphanedEncounters();
        $this->reconcileStrayEncounters();
        $this->populateOccupancy();
        $this->rollAdmissions();
        $this->captureCensus();
        $this->refreshSlas();
        $this->staffingToday();
        $this->varyOrSurgeons();
    }

    /**
     * 1b. Discharge active encounters stranded by unit-roster evolution so every
     *     live unit's census stays physically possible:
     *       - actives on soft-deleted units (retired legacy/CAD taxonomies);
     *       - per live inpatient unit, the oldest actives beyond its live bed count.
     *     Rows are kept (status flip only — the demo owns these synthetic rows);
     *     idempotent (no-ops once every unit fits).
     */
    private function dischargeOrphanedEncounters(): void
    {
        DB::update("
            UPDATE prod.encounters e
            SET status = 'discharged',
                discharged_at = COALESCE(e.discharged_at, ?::timestamp),
                updated_at = now()
            FROM prod.units u
            WHERE u.unit_id = e.unit_id AND u.is_deleted = true
              AND e.status = 'active' AND e.is_deleted = false
              AND (e.created_by IN ('demo-tuning','seeder') OR e.patient_ref LIKE 'sim-%')
        ", [now()]);

        DB::update("
            UPDATE prod.encounters SET
                status = 'discharged',
                discharged_at = COALESCE(discharged_at, ?::timestamp),
                updated_at = now()
            WHERE encounter_id IN (
                SELECT e.encounter_id
                FROM prod.encounters e
                JOIN prod.units u ON u.unit_id = e.unit_id AND u.is_deleted = false
                JOIN LATERAL (
                    SELECT count(*) AS bed_count
                    FROM prod.beds b
                    WHERE b.unit_id = u.unit_id AND b.is_deleted = false AND b.bed_type <> 'reserve'
                ) beds ON true
                WHERE e.status = 'active' AND e.is_deleted = false AND u.type <> 'ed'
                  AND (e.created_by IN ('demo-tuning','seeder') OR e.patient_ref LIKE 'sim-%')
                  AND (
                    SELECT count(*) FROM prod.encounters e2
                    WHERE e2.unit_id = e.unit_id AND e2.status = 'active' AND e2.is_deleted = false
                      AND (e2.admitted_at, e2.encounter_id) >= (e.admitted_at, e.encounter_id)
                  ) > beds.bed_count
            )
        ", [now()]);
    }

    /** Expire only synthetic forecasts. Invalid unowned observations fail validation. */
    private function clampTemporalLeaks(): void
    {
        DB::table('prod.rtdc_predictions')->where('created_by', 'seeder')
            ->whereDate('service_date', '<', FacilityTime::today())->delete();

        DB::update("UPDATE prod.encounters
            SET expected_discharge_date = admitted_at::date + 2, updated_at = ?
            WHERE is_deleted = false AND expected_discharge_date < admitted_at::date
              AND (created_by IN ('demo-tuning','seeder') OR patient_ref LIKE 'sim-%')", [now()]);
    }

    /** 2. Mark one available bed occupied per unit that has more active encounters than beds. */
    private function reconcileStrayEncounters(): void
    {
        $deficits = DB::select("
            SELECT u.unit_id,
              (SELECT count(*) FROM prod.encounters e WHERE e.unit_id = u.unit_id AND e.status = 'active' AND e.is_deleted = false)
              - (SELECT count(*) FROM prod.beds b WHERE b.unit_id = u.unit_id AND b.status = 'occupied' AND b.is_deleted = false) AS deficit
            FROM prod.units u WHERE u.is_deleted = false
        ");

        foreach ($deficits as $d) {
            if ((int) $d->deficit > 0) {
                DB::update('
                    UPDATE prod.beds SET status = \'occupied\' WHERE bed_id IN (
                        SELECT bed_id FROM prod.beds
                        WHERE unit_id = ? AND status = \'available\' AND is_deleted = false
                        ORDER BY bed_id LIMIT ?
                    )
                ', [$d->unit_id, (int) $d->deficit]);
            }
        }
    }

    /** 3. Bring each inpatient unit to ~85% occupancy with matching, bed-linked active encounters. */
    private function populateOccupancy(): void
    {
        $units = DB::select("
            SELECT u.unit_id, u.type, u.staffed_bed_count,
              (SELECT count(*) FROM prod.beds b WHERE b.unit_id = u.unit_id AND b.status = 'occupied' AND b.is_deleted = false) AS occ
            FROM prod.units u
            WHERE u.is_deleted = false AND u.type IN ('icu', 'step_down', 'med_surg')
            ORDER BY u.unit_id
        ");

        $sampler = new DistributionSampler;
        $seq = 0;
        foreach ($units as $u) {
            // Per-type target + a small deterministic per-unit jitter so units within a type vary.
            $base = self::OCCUPANCY_TARGET[$u->type] ?? 0.82;
            $target = $base + $sampler->valueInBand([-0.02, 0.02], (int) $u->unit_id);
            $goal = (int) round($target * (int) $u->staffed_bed_count);
            $delta = $goal - (int) $u->occ;
            if ($delta <= 0) {
                continue;
            }

            $beds = DB::select('
                SELECT bed_id FROM prod.beds
                WHERE unit_id = ? AND status = \'available\' AND is_deleted = false
                ORDER BY bed_id LIMIT ?
            ', [$u->unit_id, $delta]);

            foreach ($beds as $b) {
                DB::update('UPDATE prod.beds SET status = \'occupied\' WHERE bed_id = ?', [$b->bed_id]);
                $seq++;
                DB::insert("
                    INSERT INTO prod.encounters
                      (patient_ref, unit_id, bed_id, admitted_at, expected_discharge_date, acuity_tier,
                       status, created_at, updated_at, created_by, modified_by, is_deleted)
                    VALUES
                      (?, ?, ?,
                       ?, ?, ?, 'active', ?, ?, 'demo-tuning', 'demo-tuning', false)
                ", [sprintf('sim-occ-%04d', $seq), $u->unit_id, $b->bed_id, now()->subDay(), FacilityTime::today(), $this->weightedTier(self::ACUITY[$u->type]), now(), now()]);
            }
        }

        // Lower-acuity general medicine cohort. Keep the high-acuity units
        // under pressure without changing workload weights or placement rules.
        $wards = collect(app(HospitalManifest::class)->inpatientUnits())
            ->where('service_line', 'adult_med_surg')->pluck('abbr');
        DB::table('prod.encounters')
            ->whereIn('unit_id', DB::table('prod.units')->whereIn('abbreviation', $wards)
                ->where('is_deleted', false)->select('unit_id'))
            ->where('created_by', 'demo-tuning')->where('status', 'active')->where('is_deleted', false)
            ->update(['acuity_tier' => DB::raw('CASE WHEN encounter_id % 4 = 0 THEN 2 ELSE 1 END')]);
    }

    private function rollAdmissions(): void
    {
        // Stable elapsed stays for synthetic encounters only. Home owns its own episode clock.
        DB::update("UPDATE prod.encounters e
            SET admitted_at = ?::timestamp - (24 + e.encounter_id % 144) * interval '1 hour',
                expected_discharge_date = ?::date + (e.encounter_id % 5)::int,
                updated_at = ?
            FROM prod.units u
            WHERE u.unit_id=e.unit_id AND NOT u.is_deleted AND NOT e.is_deleted
              AND u.type IN ('icu','step_down','med_surg','ed') AND e.status='active'
              AND (e.created_by IN ('demo-tuning','seeder') OR e.patient_ref LIKE 'sim-%')",
            [now(), FacilityTime::today(), now()]);
    }

    private function assignEdBays(): void
    {
        $unit = DB::table('prod.units')->where('type', 'ed')->where('is_deleted', false)->value('unit_id');
        if (! $unit) {
            return;
        }
        // Preserve occupied legacy bays and turnover. Only release this scenario's assignments.
        $beds = DB::table('prod.beds')->where('unit_id', $unit)->where('is_deleted', false);
        (clone $beds)->where('modified_by', 'demo-ed-bay')->where('status', 'occupied')
            ->update(['status' => 'available']);
        $seen = DB::table('prod.ed_visits')->where('is_deleted', false)->where('patient_ref', 'like', 'sim-ed-%')
            ->whereNull('departed_at')->whereNotNull('provider_seen_at')->where('provider_seen_at', '<=', now())->count();
        $needed = max(0, $seen - (clone $beds)->where('status', 'occupied')->count());
        $ids = (clone $beds)->where('status', 'available')->orderBy('bed_id')->limit($needed)->pluck('bed_id');
        $beds->whereIn('bed_id', $ids)->update(['status' => 'occupied', 'modified_by' => 'demo-ed-bay']);
    }

    public function captureCensus(): void
    {
        // CommandCenterDemoSeeder can publish a census without running
        // the rest of the tuning pass. Count the same bays on either path.
        $this->assignEdBays();

        // Keep the refresh second. Rounding down can let an older snapshot
        // from this minute outrank the finalized bay assignments.
        $cutoff = now()->startOfSecond();
        $rows = DB::select("SELECT u.unit_id,u.type,u.staffed_bed_count,
            count(*) FILTER (WHERE b.status='occupied') AS occupied,
            count(*) FILTER (WHERE b.status='available') AS available,
            count(*) FILTER (WHERE b.status='blocked') AS blocked
            FROM prod.units u JOIN prod.beds b USING(unit_id)
            WHERE NOT u.is_deleted AND NOT b.is_deleted AND b.bed_type <> 'reserve'
              AND u.type IN ('icu','step_down','med_surg','ed')
            GROUP BY u.unit_id,u.type,u.staffed_bed_count");
        foreach ($rows as $row) {
            $adjustment = match ($row->type) {
                'icu' => 2, 'step_down' => 1, default => 0
            };
            DB::table('prod.census_snapshots')->updateOrInsert(
                ['unit_id' => $row->unit_id, 'captured_at' => $cutoff],
                ['staffed_beds' => $row->staffed_bed_count, 'occupied' => $row->occupied,
                    'available' => $row->available, 'blocked' => $row->blocked,
                    'acuity_adjusted_capacity' => min($row->staffed_bed_count, $row->occupied + $adjustment),
                    'updated_at' => now(), 'created_at' => now()]);
        }
    }

    private function refreshSlas(): void
    {
        $anchor = now()->toDateTimeString();
        DB::update("
            UPDATE prod.evs_requests
            SET needed_at = ?::timestamp + ((evs_request_id % 110 - 30)||' minutes')::interval
            WHERE requested_by = 'demo-seeder' AND status NOT IN ('completed', 'canceled', 'failed')
        ", [$anchor]);

        // Transport deadlines otherwise drift to 100%-overdue: the rolling
        // refresh re-seeds via CommandCenterDemoSeeder — never
        // OperationalDemoDataService::rollForward — so nothing resets these
        // against the moving anchor and every active request eventually breaches
        // SLA. Reset DETERMINISTICALLY (no random()) so strict demo validation
        // stays reproducible: every fifth active request, ordered by id, is left
        // overdue → ~20% breaching, matching the seed-time cohort and the
        // plausibility_targets.transport_overdue_share_max ceiling. The request
        // table carries no append-only trigger (only transport_events/commands/
        // handoff_evidence do), so this UPDATE is sanctioned.
        DB::update("
            WITH ranked AS (
                SELECT transport_request_id,
                       row_number() OVER (ORDER BY transport_request_id) AS rn
                FROM prod.transport_requests
                WHERE completed_at IS NULL AND requested_by IN (?,?) AND NOT is_deleted
            )
            UPDATE prod.transport_requests tr
            SET needed_at = CASE
                    WHEN ranked.rn % 5 = 0
                        THEN ?::timestamp - ((5 + (ranked.rn % 3) * 5)||' minutes')::interval
                        ELSE ?::timestamp + ((15 + (ranked.rn % 4) * 10)||' minutes')::interval
                END
            FROM ranked
            WHERE tr.transport_request_id = ranked.transport_request_id
        ", [OperationalDemoDataService::OWNER, OperationalDemoDataService::LEGACY_OWNER, $anchor, $anchor]);
    }

    /** 5. Keep only the scenario-owned staffing request targets near the current rehearsal window. */
    private function staffingToday(): void
    {
        DB::update("
            UPDATE prod.staffing_requests
            SET needed_by = ?::timestamp + ((length(role)*17 % 180 - 30)||' minutes')::interval
            WHERE requested_by = ? AND status IN ('requested', 'open', 'sourcing', 'escalated')
        ", [now(), OperationalDemoDataService::OWNER]);
    }

    /** 6. Round-robin the four flagship attendings across the anchor day so the board varies. */
    private function varyOrSurgeons(): void
    {
        $anchor = DB::scalar('SELECT max(surgery_date) FROM prod.or_cases WHERE is_deleted = false');
        if ($anchor === null) {
            return;
        }

        $surgeons = DB::select("
            SELECT provider_id FROM prod.providers
            WHERE name IN ('Dr. Sofia Marchetti', 'Dr. James Okonkwo', 'Dr. Hannah Wexler', 'Dr. Rahul Desai')
            ORDER BY provider_id
        ");
        if (count($surgeons) < 2) {
            return;
        }

        $cases = DB::select('
            SELECT case_id FROM prod.or_cases
            WHERE surgery_date = ? AND is_deleted = false
            ORDER BY room_id, scheduled_start_time
        ', [$anchor]);

        foreach ($cases as $i => $c) {
            $sid = $surgeons[$i % count($surgeons)]->provider_id;
            DB::update('UPDATE prod.or_cases SET primary_surgeon_id = ? WHERE case_id = ?', [$sid, $c->case_id]);
        }
    }

    /** Weighted random acuity tier. $weights = [tier => weight]. */
    private function weightedTier(array $weights): int
    {
        $total = array_sum($weights);
        $roll = mt_rand(1, $total);
        $acc = 0;
        foreach ($weights as $tier => $weight) {
            $acc += $weight;
            if ($roll <= $acc) {
                return $tier;
            }
        }

        return (int) array_key_first($weights);
    }
}
