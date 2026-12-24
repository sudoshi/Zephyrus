<?php

namespace Tests\Feature\Ops;

use App\Models\User;
use App\Services\Ops\Agents\AgentToolRegistry;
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
