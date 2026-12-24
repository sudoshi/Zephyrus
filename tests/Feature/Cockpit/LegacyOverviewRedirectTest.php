<?php

namespace Tests\Feature\Cockpit;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * P4a acceptance: every legacy /dashboard/* overview bookmark resolves to the
 * cockpit with the matching drill open (D4 — permanent redirects), the route
 * names survive for internal resolvers, and /home is gone.
 */
class LegacyOverviewRedirectTest extends TestCase
{
    use RefreshDatabase;

    /** The D4 map: legacy overview URL → cockpit drill domain. */
    private const REDIRECTS = [
        '/dashboard/rtdc' => 'rtdc',
        '/dashboard/perioperative' => 'periop',
        '/dashboard/emergency' => 'ed',
        '/dashboard/improvement' => 'quality',
        '/dashboard/transport' => 'flow',
    ];

    public function test_legacy_overviews_redirect_to_the_matching_cockpit_drill(): void
    {
        $user = User::factory()->create(['is_active' => true]);

        foreach (self::REDIRECTS as $uri => $domain) {
            $this->actingAs($user)
                ->get($uri)
                ->assertRedirect("/dashboard?drill={$domain}");
        }
    }

    public function test_the_rollback_flag_serves_the_original_overviews_under_the_same_names(): void
    {
        config(['cockpit.overview_redirects_enabled' => false]);
        // The flag is read when routes are registered, as after a cache rebuild.
        Route::middleware('web')->group(base_path('routes/web.php'));
        $user = User::factory()->create(['is_active' => true]);

        foreach ([
            '/dashboard/rtdc' => 'Dashboard/RTDC',
            '/dashboard/perioperative' => 'Dashboard/Perioperative',
            '/dashboard/emergency' => 'Dashboard/ED',
            '/dashboard/improvement' => 'Dashboard/Improvement',
            '/dashboard/transport' => 'Transport/Dashboard',
        ] as $uri => $component) {
            $this->actingAs($user)->get($uri)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component($component));
        }
        $this->test_legacy_overview_route_names_still_resolve();
    }

    public function test_legacy_overview_route_names_still_resolve(): void
    {
        // /improvement/overview and setPreference() resolve these by name;
        // the redirect conversion must not orphan them.
        foreach (['rtdc', 'perioperative', 'emergency', 'improvement', 'transport'] as $key) {
            $this->assertSame(url("/dashboard/{$key}"), route("dashboard.{$key}"));
        }
    }

    public function test_home_route_is_deleted(): void
    {
        $user = User::factory()->create(['is_active' => true]);

        $this->actingAs($user)->get('/home')->assertNotFound();
    }
}
