<?php

namespace Tests\Feature\Eddy;

use App\Models\User;
use App\Services\Eddy\EddyActionService;
use App\Services\Eddy\EddyLearningService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EddyRailAndHuddlePrepTest extends TestCase
{
    use RefreshDatabase;

    public function test_rail_returns_live_capacity_sources_and_pending_eddy_approvals(): void
    {
        $owner = User::factory()->create(['role' => 'bed_manager']);
        $other = User::factory()->create(['role' => 'bed_manager']);

        app(EddyActionService::class)->propose($owner, [
            'action_type' => 'flag_barrier',
            'title' => '3W CT delay holding discharges',
            'surface' => 'rtdc',
            'rationale' => 'Two discharges waiting on CT reads.',
        ], approve: false);

        $this->actingAs($owner)
            ->getJson('/api/eddy/rail?surface=rtdc')
            ->assertOk()
            ->assertJsonPath('data.surface', 'rtdc')
            ->assertJsonCount(1, 'data.pending_approvals')
            ->assertJsonPath('data.pending_approvals.0.title', '3W CT delay holding discharges')
            ->assertJsonPath('data.pending_approvals.0.version', 1);

        // Non-admin other user does not see owner's pending approvals.
        $this->actingAs($other)
            ->getJson('/api/eddy/rail?surface=rtdc')
            ->assertOk()
            ->assertJsonCount(0, 'data.pending_approvals');
    }

    public function test_huddle_prep_returns_bounded_dossier_and_copyable_draft(): void
    {
        $user = User::factory()->create(['role' => 'bed_manager']);

        app(EddyActionService::class)->propose($user, [
            'action_type' => 'propose_huddle_action',
            'title' => 'Escalate 4E EVS turnover',
            'surface' => 'rtdc',
            'rationale' => 'Four dirty beds blocking ED admits.',
        ], approve: false);

        $this->actingAs($user)
            ->getJson('/api/eddy/huddle-prep?surface=rtdc')
            ->assertOk()
            ->assertJsonPath('data.surface', 'rtdc')
            ->assertJsonPath('data.pending_count', 1)
            ->assertJsonPath('data.draft.kind', 'huddle_brief')
            ->assertJsonStructure(['data' => ['markdown', 'sources', 'draft' => ['subject', 'body'], 'follow_ups']]);
    }

    public function test_learning_summary_and_reset_endpoints(): void
    {
        $user = User::factory()->create();
        $learning = app(EddyLearningService::class);
        $learning->recordDecision($user, 'flag_barrier', 'approved');
        $learning->recordDecision($user, 'flag_barrier', 'approved');
        $learning->recordDecision($user, 'propose_bed_placement', 'rejected');

        $this->actingAs($user)
            ->getJson('/api/eddy/learning')
            ->assertOk()
            ->assertJsonPath('data.enabled', true)
            ->assertJsonPath('data.weights.0.action_type', 'flag_barrier')
            ->assertJsonPath('data.weights.0.net', 2);

        $this->actingAs($user)
            ->postJson('/api/eddy/learning/reset')
            ->assertOk()
            ->assertJsonPath('data.reset', true);

        $this->actingAs($user)
            ->getJson('/api/eddy/learning')
            ->assertOk()
            ->assertJsonCount(0, 'data.weights');
    }
}
