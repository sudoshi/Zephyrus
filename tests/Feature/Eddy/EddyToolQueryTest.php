<?php

namespace Tests\Feature\Eddy;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EddyToolQueryTest extends TestCase
{
    use RefreshDatabase;

    public function test_web_operator_can_invoke_read_only_operational_tools(): void
    {
        $user = User::factory()->create(['role' => 'bed_manager']);

        $this->actingAs($user)
            ->postJson('/api/eddy/tools/query', ['tool' => 'query_capacity_snapshot'])
            ->assertOk()
            ->assertJsonPath('data.tool', 'query_capacity_snapshot')
            ->assertJsonStructure(['data' => ['tool', 'result' => ['summary', 'findings']]]);

        $this->actingAs($user)
            ->postJson('/api/eddy/tools/query', ['tool' => 'drop_database'])
            ->assertStatus(422);
    }

    public function test_agent_token_with_ops_read_can_query_tools(): void
    {
        $user = User::factory()->create(['role' => 'bed_manager']);
        $readToken = $user->createToken('eddy-reader', ['ops:read'])->plainTextToken;

        $this->withToken($readToken)
            ->postJson('/api/eddy/agent/tools/query', ['tool' => 'query_capacity_snapshot'])
            ->assertOk()
            ->assertJsonPath('data.tool', 'query_capacity_snapshot');
    }

    public function test_agent_token_without_ops_read_is_forbidden(): void
    {
        $user = User::factory()->create(['role' => 'bed_manager']);
        $draftOnlyToken = $user->createToken('eddy-drafter', ['ops:draft'])->plainTextToken;

        $this->withToken($draftOnlyToken)
            ->postJson('/api/eddy/agent/tools/query', ['tool' => 'query_capacity_snapshot'])
            ->assertForbidden()
            ->assertJsonPath('error.code', 'machine_ability_required');
    }
}
