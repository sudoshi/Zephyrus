<?php

namespace Tests\Feature\Ops;

use App\Models\User;
use App\Services\CommandCenterDataService;
use App\Services\Ops\Agents\AgentToolRegistry;
use App\Services\Ops\OperationsRecommendationService;
use App\Services\Transport\TransportOperationsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

final class ExecutiveBriefEvidenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_headline_reports_the_recorded_number_of_pending_approvals(): void
    {
        $this->assertStringContainsString('No actions are pending approval.', $this->brief()['headline']);

        $this->pendingApproval();
        $this->assertStringContainsString('1 action is pending approval.', $this->brief()['headline']);

        $this->pendingApproval();
        $this->assertStringContainsString('2 actions are pending approval.', $this->brief()['headline']);
    }

    public function test_the_brief_does_not_claim_a_confidence_it_did_not_measure(): void
    {
        $this->assertStringNotContainsStringIgnoringCase('high-confidence', json_encode($this->brief()));
    }

    public function test_missing_census_and_staffing_plans_are_unknown_rather_than_zero_or_clear(): void
    {
        $situation = collect($this->brief()['situation'])->keyBy('domain');

        $this->assertStringContainsString('No census is recorded', $situation['Capacity']['detail']);
        $this->assertStringContainsString('No staffing plan is recorded', $situation['Staffing']['detail']);
    }

    public function test_each_source_states_the_age_of_its_last_record(): void
    {
        $lineage = collect($this->brief()['sourceLineage']);

        $this->assertNotEmpty($lineage);
        $this->assertSame(['No records'], $lineage->where('domain', 'Capacity census')->pluck('detail')->all());
        $this->assertNotContains('', $lineage->pluck('detail')->all());
    }

    public function test_the_brief_and_the_command_center_count_the_same_beds_and_boarders(): void
    {
        $ward = $this->unit('5 East', 'med_surg');
        $emergency = $this->unit('Emergency', 'ed');
        $closed = $this->unit('Closed ward', 'med_surg', deleted: true);
        $this->census($ward, available: 9, at: now()->subHours(3)); // superseded
        $this->census($ward, available: 4, at: now()->subMinutes(5));
        $this->census($emergency, available: 3, at: now()->subMinutes(5));
        $this->census($closed, available: 20, at: now()->subMinutes(5));
        DB::table('prod.bed_requests')->insert([
            'patient_ref' => 'parity-request', 'source' => 'ed', 'acuity_tier' => 2, 'isolation_required' => 'none',
            'required_unit_type' => 'any', 'status' => 'pending', 'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('prod.ed_visits')->insert(array_map(fn (int $i): array => [
            'patient_ref' => "parity-boarder-{$i}", 'arrived_at' => now()->subHours(6), 'esi_level' => 2, 'disposition' => 'admitted',
            'admit_decision_at' => now()->subHours(3), 'bed_assigned_at' => null, 'unit_id' => $emergency,
            'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
        ], [1, 2]));

        $this->assertSame(['available' => 7, 'netBeds' => 6, 'edBoarders' => 2], $this->briefCounts());
        $this->assertSame($this->cockpitCounts(), array_diff_key($this->briefCounts(), ['available' => true]));
    }

    public function test_the_brief_reads_the_bed_board_when_no_census_was_taken_as_the_command_center_does(): void
    {
        $ward = $this->unit('5 East', 'med_surg');
        DB::table('prod.beds')->insert(array_map(fn (string $status, int $i): array => [
            'unit_id' => $ward, 'label' => "5E-{$i}", 'status' => $status, 'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
        ], ['available', 'available', 'occupied'], [1, 2, 3]));

        $this->assertSame(['available' => 2, 'netBeds' => 2, 'edBoarders' => 0], $this->briefCounts());
        $this->assertSame($this->cockpitCounts(), array_diff_key($this->briefCounts(), ['available' => true]));
        $this->assertNull(app(AgentToolRegistry::class)->capacitySnapshot()['summary']['latestCensusAtIso']);
    }

    public function test_a_recommendation_counts_every_boarder_the_command_center_counts(): void
    {
        $emergency = $this->unit('Emergency', 'ed');
        DB::table('prod.ed_visits')->insert(array_map(fn (int $i): array => [
            'patient_ref' => "many-boarders-{$i}", 'arrived_at' => now()->subHours(6), 'esi_level' => 2, 'disposition' => 'admitted',
            'admit_decision_at' => now()->subHour(), 'bed_assigned_at' => null, 'unit_id' => $emergency,
            'is_deleted' => false, 'created_at' => now(), 'updated_at' => now(),
        ], range(1, 20)));

        app(OperationsRecommendationService::class)->generate();
        $recommendation = DB::table('ops.recommendations')->where('recommendation_type', 'ed_boarding')->first();

        $this->assertSame(20, $this->cockpitCounts()['edBoarders']);
        $this->assertSame('20 admitted ED patients awaiting bed assignment', $recommendation?->title);
    }

    public function test_transport_at_risk_matches_the_transport_board_until_the_trip_ends(): void
    {
        foreach (TransportOperationsService::ACTIVE_STATUSES as $status) {
            $this->trip($status, 'stat', now()->addHour());
        }
        $this->trip('en_route', 'routine', now()->subMinutes(20)); // overdue
        $this->trip('dispatched', 'routine', now()->addHour()); // on time
        $this->trip('completed', 'stat', now()->subHour());
        $this->trip('canceled', 'stat', now()->subHour());
        $expected = count(TransportOperationsService::ACTIVE_STATUSES) + 1;

        $this->assertSame($expected, app(TransportOperationsService::class)->overview()['metrics']['at_risk']);
        $this->assertSame($expected, app(AgentToolRegistry::class)->capacitySnapshot()['summary']['transportAtRisk']);

        app(OperationsRecommendationService::class)->generate();
        $recommendation = DB::table('ops.recommendations')->where('recommendation_type', 'transport_sla_risk')->first();
        $this->assertSame("{$expected} transport requests at SLA risk", $recommendation?->title);
    }

    /** @return array{available: int, netBeds: int, edBoarders: int} */
    private function briefCounts(): array
    {
        $summary = app(AgentToolRegistry::class)->capacitySnapshot()['summary'];

        return ['available' => $summary['availableBeds'], 'netBeds' => $summary['netBeds'], 'edBoarders' => $summary['edBoarders']];
    }

    /** @return array{netBeds: int, edBoarders: int} */
    private function cockpitCounts(): array
    {
        $metrics = collect(app(CommandCenterDataService::class)->build()['heroMetrics'])->pluck('value', 'key');

        return ['netBeds' => $metrics['net_beds'], 'edBoarders' => $metrics['ed_boarding']];
    }

    private function unit(string $name, string $type, bool $deleted = false): int
    {
        return (int) DB::table('prod.units')->insertGetId([
            'name' => $name, 'type' => $type, 'staffed_bed_count' => 30, 'is_deleted' => $deleted, 'created_at' => now(), 'updated_at' => now(),
        ], 'unit_id');
    }

    private function census(int $unitId, int $available, mixed $at): void
    {
        DB::table('prod.census_snapshots')->insert([
            'unit_id' => $unitId, 'captured_at' => $at, 'staffed_beds' => 30, 'occupied' => 30 - $available, 'available' => $available,
            'blocked' => 0, 'acuity_adjusted_capacity' => $available, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function trip(string $status, string $priority, mixed $neededAt): void
    {
        DB::table('prod.transport_requests')->insert([
            'request_uuid' => (string) Str::uuid(), 'request_type' => 'inpatient', 'priority' => $priority, 'status' => $status,
            'patient_ref' => 'parity-trip', 'origin' => '5 East', 'destination' => 'Imaging', 'requested_at' => now()->subHour(),
            'needed_at' => $neededAt, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    private function brief(): array
    {
        return app(AgentToolRegistry::class)->call('executive_brief.compose', [], User::factory()->create());
    }

    private function pendingApproval(): void
    {
        $recommendation = DB::table('ops.recommendations')->insertGetId([
            'recommendation_uuid' => (string) Str::uuid(), 'recommendation_type' => 'bed_pressure',
            'scope_type' => 'hospital', 'title' => 'Open beds', 'rationale' => 'Test', 'risk_level' => 'high',
            'status' => 'draft', 'created_at' => now(), 'updated_at' => now(),
        ], 'recommendation_id');
        $action = DB::table('ops.actions')->insertGetId([
            'action_uuid' => (string) Str::uuid(), 'recommendation_id' => $recommendation,
            'action_type' => 'review', 'status' => 'draft', 'created_at' => now(), 'updated_at' => now(),
        ], 'action_id');
        DB::table('ops.approvals')->insert([
            'approval_uuid' => (string) Str::uuid(), 'action_id' => $action, 'status' => 'pending',
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
}
