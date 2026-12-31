<?php

namespace Tests\Feature\Deployment;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Staffing Alignment is presented under Staffing administration while the
 * deployment/staffing URL remains an authorized legacy redirect.
 *
 * Plan: docs/superpowers/plans/2026-07-04-staffing-alignment-wizard-implementation.md (§9, §11)
 */
class StaffingWizardPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_before_staffing_authorization(): void
    {
        $this->get('/staffing/administration')->assertRedirect('/login');
    }

    public function test_frontline_and_executive_are_forbidden(): void
    {
        foreach (['user', 'executive'] as $role) {
            $user = User::factory()->create(['role' => $role, 'must_change_password' => false]);
            $this->actingAs($user)->get('/staffing/administration')->assertForbidden();
        }
    }

    public function test_config_roles_render_the_wizard(): void
    {
        foreach (['superuser', 'admin', 'ops-leader', 'super-admin'] as $role) {
            $user = User::factory()->create(['role' => $role, 'must_change_password' => false]);

            $this->actingAs($user)
                ->get('/staffing/administration')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('Deployment/StaffingWizard'));
        }
    }

    public function test_legacy_staffing_route_redirects_after_authorization(): void
    {
        $user = User::factory()->create(['role' => 'superuser', 'must_change_password' => false]);

        $this->actingAs($user)
            ->get('/deployment/staffing')
            ->assertRedirect('/staffing/administration');

        $executive = User::factory()->create(['role' => 'executive', 'must_change_password' => false]);
        $this->actingAs($executive)->get('/deployment/staffing')->assertForbidden();
    }
}
