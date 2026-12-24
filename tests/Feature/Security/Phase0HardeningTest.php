<?php

namespace Tests\Feature\Security;

use App\Models\Ops\MetricDefinition;
use App\Models\User;
use Database\Seeders\CockpitKpiDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase0HardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_must_change_password_blocks_web_and_api_routes_server_side(): void
    {
        $tempUser = User::factory()->create([
            'role' => 'ops_leader',
            'must_change_password' => true,
        ]);

        // HTML web navigation is redirected to /change-password
        $this->actingAs($tempUser)
            ->get('/dashboard')
            ->assertRedirect(route('password.change'));

        // Direct JSON API calls are refused with 403 password_change_required
        $this->actingAs($tempUser)
            ->getJson('/api/rtdc/units')
            ->assertStatus(403)
            ->assertJsonPath('error.code', 'password_change_required');

        // Password change page itself remains reachable
        $this->actingAs($tempUser)
            ->get('/change-password')
            ->assertOk();
    }

    public function test_direct_kpi_definition_put_endpoint_is_retired_in_favor_of_governed_changes(): void
    {
        $this->seed(CockpitKpiDefinitionSeeder::class);
        $definition = MetricDefinition::query()->firstOrFail();
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)
            ->putJson("/api/cockpit/kpi-definitions/{$definition->metric_key}", ['warn_edge' => 42.5])
            ->assertStatus(410)
            ->assertJsonPath('error.code', 'governed_change_required');
    }

    public function test_unprivileged_user_is_denied_mutating_clinical_and_operational_endpoints(): void
    {
        config()->set('home_hospital.enabled', true);
        config()->set('services.arena.enabled', true);
        config()->set('services.arena.ai_enabled', true);

        $basicUser = User::factory()->create(['role' => 'user']);

        $this->actingAs($basicUser)->postJson('/api/home/escalations', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/api/home/referrals', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/api/rtdc/barriers', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/api/rtdc/bed-requests', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/rtdc/update-red-stretch-plan', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/api/evs/requests', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/api/arena/copilot/query', [])->assertForbidden();
        $this->actingAs($basicUser)->postJson('/improvement/pdsa', [])->assertForbidden();
    }
}
