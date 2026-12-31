<?php

namespace App\Services\Demo;

use App\Jobs\RefreshCockpitSnapshot;
use App\Security\ClinicalPayloads\ClinicalPayloadStore;
use App\Services\Demo\Ancillary\AncillaryDemoScenarioService;
use Carbon\CarbonImmutable;
use Database\Seeders\RtdcSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

/**
 * Rolling-demo refresh coordinator (plan §6 / FEEDBACK Wave 1).
 *
 * Wraps the Wave-0 runbook into ONE guarded, ledgered batch so the demo stays current
 * unattended instead of re-staling in a few days. Execution order (plan §6.1):
 *   1. acquire a PostgreSQL advisory lock (the scheduler also uses withoutOverlapping);
 *   2. open the ops.demo_refresh_runs ledger row and freeze one anchor (DemoClock);
 *   3. run the domain refreshers at that anchor;
 *   4. recompute ops.source_freshness (otherwise it is only refreshed lazily on page loads);
 *   5. run the invariants;
 *   6. publish the cockpit snapshot ONLY if critical invariants pass — otherwise the last
 *      known-good snapshot is preserved and the batch is marked failed (§6.2);
 *   7. close the ledger row and return a structured summary.
 *
 * Database changes publish together. The attempt ledger survives a rolled-back batch.
 */
final class DemoRefreshCoordinator
{
    private const LOCK_KEY = 728041;

    private const SEED_VERSION = '2026-12-30-summit';

    public function __construct(
        private readonly DemoInvariantService $invariants,
        private readonly AncillaryDemoScenarioService $ancillary,
    ) {}

    /** @return array<string, mixed> */
    public function previewAncillary(DemoClock $clock): array
    {
        return $this->ancillary->preview($clock);
    }

    /**
     * @return array{refreshId:string,status:string,anchor:string,durationMs:int,
     *   domains:list<array<string,mixed>>,invariants:array<string,mixed>,published:bool,error:?string}
     */
    public function refresh(DemoClock $clock): array
    {
        if (! $this->acquireLock()) {
            return [
                'refreshId' => '', 'status' => 'locked', 'anchor' => $clock->key(), 'durationMs' => 0,
                'domains' => [], 'invariants' => [], 'published' => false,
                'error' => 'another demo-refresh holds the advisory lock',
            ];
        }

        $refreshId = (string) Str::uuid();
        $startedAt = now();
        $previous = Carbon::getTestNow();
        $level = DB::transactionLevel();
        $ledgerOpen = false;

        $domains = [];
        $error = null;
        $published = false;
        $status = 'running';
        $invariantSummary = [];
        $before = null;

        try {
            $this->openLedger($refreshId, $clock, $startedAt);
            $ledgerOpen = true;
            $store = app(ClinicalPayloadStore::class)->readiness();
            if ($store['status'] !== 'ready') {
                throw new \RuntimeException('Ancillary payload store unavailable: '.($store['errorCode'] ?? 'unknown'));
            }

            DB::beginTransaction();
            Carbon::setTestNow($clock->anchor()->utc());
            // Use the same writer lock as the standalone rebase. An hourly
            // capture must not change the baseline during the batch.
            DB::statement('LOCK TABLE flow_core.occupancy_snapshots IN SHARE ROW EXCLUSIVE MODE');
            $before = $this->invariants->futureCaptureTimes($clock);
            $flow = $this->step('flow', fn () => Artisan::call('patient-flow:rebase-synthetic', ['--anchor' => $clock->key()]));
            $domains[] = $flow;
            if (! $flow['ok']) {
                throw new \RuntimeException('demo refresh domain failed: flow');
            }

            // Detect a bad shift before generating ancillary objects outside
            // the database. The publication check repeats this against the
            // same baseline after all remaining domains have run.
            $invariantSummary = $this->summarize($this->invariants->occupancyFindings($clock, $before));
            if ($invariantSummary['criticalFailed'] > 0) {
                throw new \RuntimeException('critical invariants failed: '.implode(', ', $invariantSummary['criticalKeys']));
            }

            $domains[] = $this->step('inventory', fn () => app(RtdcSeeder::class)->syncInventory());
            $domains[] = $this->step('operational', fn () => Artisan::call('db:seed', ['--class' => 'CommandCenterDemoSeeder', '--force' => true]));
            $domains[] = $this->step('tuning', fn () => Artisan::call('db:seed', ['--class' => 'DemoTuningSeeder', '--force' => true]));
            // Re-anchor Virtual Rounds onto the freshly-rebased census so a
            // walkthrough always opens onto a live board. --refresh retires the
            // stale open run and rebuilds the cohort at the new cutoff. Gated on
            // the feature flag; absent entirely when Virtual Rounds is off.
            if (config('rounds.enabled') && config('rounds.demo_units') !== []) {
                $domains[] = $this->step('rounds', fn () => Artisan::call('rounds:seed-demo', [
                    '--units' => implode(',', (array) config('rounds.demo_units')),
                    '--refresh' => true,
                ]));
            }
            // Re-anchor the Home Hospital virtual ward (episodes, visits,
            // referral funnel) onto the fresh census. Gated on the feature
            // flag; absent entirely when Home Hospital is off. Idempotent —
            // the seeder keys every row on natural keys.
            if (config('home_hospital.enabled')) {
                $domains[] = $this->step('home_hospital', fn () => Artisan::call('db:seed', ['--class' => 'HomeHospitalDemoSeeder', '--force' => true]));
            }
            $domains[] = $this->step('ancillary', fn () => $this->ancillary->refresh($clock));
            $domains[] = $this->step('ancillary_ocel', fn () => Artisan::call('ocel:project-ancillary', [
                '--since' => $clock->windowStart()->toIso8601String(),
                '--until' => $clock->windowEnd()->toIso8601String(),
            ]));
            // Hourly flow:snapshot owns recorded history. Initial backfill
            // belongs to setup and is never repeated by this refresh.
            $domains[] = $this->step('source_freshness', fn () => $this->refreshSourceFreshness());
            // The rebase replaced the operational world, so alert lifecycle rows
            // describe conditions that no longer exist — clear them to history and
            // let the post-refresh snapshots re-derive fresh, honestly-aged alerts
            // (HFE audit TIME-01: no 300-hour-old "active" clocks on a 6h demo).
            $domains[] = $this->step('alerts', fn () => $this->resetAlertLifecycle());
            $domains[] = $this->step('approvals', fn () => app(PendingApprovalRefresh::class)->refresh($clock));

            $failedDomains = array_values(array_filter($domains, fn (array $domain): bool => ! $domain['ok']));
            if ($failedDomains !== []) {
                throw new \RuntimeException('demo refresh domain failed: '.implode(', ', array_column($failedDomains, 'domain')));
            }

            $invariantSummary = $this->summarize($this->invariants->run($clock, $before));
            if ($invariantSummary['criticalFailed'] === 0) {
                // Publish the aggregate only when the batch is coherent.
                dispatch_sync(new RefreshCockpitSnapshot);
                DB::commit();
                $published = true;
                $status = 'passed';
            } else {
                $status = 'failed';
                $error = 'critical invariants failed: '.implode(', ', $invariantSummary['criticalKeys']);
            }
        } catch (Throwable $e) {
            $status = 'failed';
            $error = $e->getMessage();
        } finally {
            Carbon::setTestNow($previous);
            try {
                if (DB::transactionLevel() > $level) {
                    DB::rollBack($level);
                }
                if ($ledgerOpen) {
                    $this->closeLedger($refreshId, $status, $domains, $invariantSummary, $error, $before);
                }
            } finally {
                $this->releaseLock();
            }
        }

        return [
            'refreshId' => $refreshId,
            'status' => $status,
            'anchor' => $clock->key(),
            'durationMs' => (int) $startedAt->diffInMilliseconds(now()),
            'domains' => $domains,
            'invariants' => $invariantSummary,
            'published' => $published,
            'error' => $error,
        ];
    }

    /**
     * Reset the cockpit alert lifecycle after a world rebase: un-fired pending
     * accumulator rows vanish (they never happened), open alerts close to
     * history with an honest cleared_at. Fresh candidates re-open within the
     * normal damping window on the post-refresh snapshots.
     */
    public function resetAlertLifecycle(): void
    {
        DB::table('prod.cockpit_alerts')
            ->whereNull('cleared_at')
            ->where('status', 'pending')
            ->delete();

        DB::table('prod.cockpit_alerts')
            ->whereNull('cleared_at')
            ->update(['cleared_at' => now(), 'hold_count' => 0]);
    }

    /** Recompute ops.source_freshness from each source's own registered column (plan §10.2). */
    public function refreshSourceFreshness(): void
    {
        $rows = DB::table('ops.source_freshness')->get();
        foreach ($rows as $row) {
            $schema = $this->safeIdent($row->source_schema);
            $table = $this->safeIdent($row->source_table);
            $col = $this->safeIdent($row->freshness_column);
            if ($schema === null || $table === null || $col === null) {
                continue;
            }

            $stat = DB::selectOne("SELECT count(*) AS n, max(\"{$col}\") AS latest FROM \"{$schema}\".\"{$table}\"");
            $count = (int) ($stat->n ?? 0);
            $latest = $stat->latest ?? null;

            $status = $this->freshnessStatus($latest, $count, (int) $row->expected_lag_minutes, (int) $row->warning_lag_minutes);

            DB::table('ops.source_freshness')->where('source_freshness_id', $row->source_freshness_id)->update([
                'latest_observed_at' => $latest,
                'record_count' => $count,
                'status' => $status,
                'checked_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    // ---- ledger ----

    private function openLedger(string $refreshId, DemoClock $clock, Carbon $startedAt): void
    {
        DB::table('ops.demo_refresh_runs')->insert([
            'refresh_id' => $refreshId,
            'scenario_key' => (string) config('demo.scenario', 'summit-reference'),
            'seed_version' => self::SEED_VERSION,
            'anchor_at' => $clock->anchor(),
            'window_start_at' => $clock->windowStart(),
            'window_end_at' => $clock->windowEnd(),
            'started_at' => $startedAt,
            'status' => 'running',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /** @param array<int,string>|null $before Future capture times by ID, oldest first. */
    private function closeLedger(string $refreshId, string $status, array $domains, array $invariants, ?string $error, ?array $before): void
    {
        // Store the aggregate evidence only in the run ledger. Never emit the
        // individual checkpoint IDs or change the public health response.
        if ($before !== null) {
            $latest = $before[array_key_last($before)] ?? null;
            $invariants['legacyFutureOccupancy'] = [
                'count' => count($before),
                'maxSnapshotAt' => $latest === null ? null : CarbonImmutable::parse($latest)->utc()->toIso8601String(),
            ];
        }

        DB::table('ops.demo_refresh_runs')->where('refresh_id', $refreshId)->update([
            'status' => $status,
            'completed_at' => now(),
            'domain_results' => json_encode($domains),
            'invariant_results' => json_encode($invariants),
            'error_summary' => $error,
            'updated_at' => now(),
        ]);
    }

    // ---- helpers ----

    private function summarize(array $findings): array
    {
        $critical = array_filter($findings, fn ($f) => $f['severity'] === 'critical' && ! $f['passed']);
        $warnings = array_filter($findings, fn ($f) => $f['severity'] === 'warning' && ! $f['passed']);

        return [
            'total' => count($findings),
            'criticalFailed' => count($critical),
            'warningFailed' => count($warnings),
            'criticalKeys' => array_column($critical, 'key'),
        ];
    }

    /** @return array{domain:string,ok:bool,ms:int,exit:?int,error:?string,result:mixed} */
    private function step(string $domain, callable $fn): array
    {
        $t0 = microtime(true);
        try {
            $result = $fn();

            return ['domain' => $domain, 'ok' => ($result === null || ! is_int($result) || $result === 0), 'ms' => (int) round((microtime(true) - $t0) * 1000), 'exit' => is_int($result) ? $result : null, 'error' => null, 'result' => is_array($result) ? $result : null];
        } catch (Throwable $e) {
            return ['domain' => $domain, 'ok' => false, 'ms' => (int) round((microtime(true) - $t0) * 1000), 'exit' => null, 'error' => $e->getMessage(), 'result' => null];
        }
    }

    private function freshnessStatus(mixed $latest, int $count, int $expectedLag, int $warningLag): string
    {
        if ($count === 0) {
            return 'warning';
        }
        if ($latest === null) {
            return 'critical';
        }
        $minutes = abs(now()->diffInMinutes(CarbonImmutable::parse($latest)));
        if ($minutes <= $expectedLag) {
            return 'success';
        }
        if ($minutes <= $warningLag) {
            return 'warning';
        }

        return 'critical';
    }

    private function safeIdent(?string $ident): ?string
    {
        return is_string($ident) && preg_match('/^[a-z_][a-z0-9_]*$/i', $ident) ? $ident : null;
    }

    private function acquireLock(): bool
    {
        $row = DB::selectOne('SELECT pg_try_advisory_lock(?) AS locked', [self::LOCK_KEY]);

        return (bool) ($row->locked ?? false);
    }

    private function releaseLock(): void
    {
        DB::statement('SELECT pg_advisory_unlock(?)', [self::LOCK_KEY]);
    }
}
