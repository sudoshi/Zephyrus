<?php

declare(strict_types=1);

namespace Tests\Feature\Authorization;

use App\Models\User;
use App\Services\CarePathways\CatalogImportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarePathwayRawFixture;
use Tests\TestCase;

/**
 * Opens navigation destinations as fixture accounts and compares what the menu
 * shows with what the server allows. The destination list is written from
 * navigationConfig.ts by tests/js/config/navigationDestinations.test.ts.
 */
final class NavigationRouteParityTest extends TestCase
{
    use CarePathwayRawFixture;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // The catalog page answers 404 until a catalog has been adopted.
        $this->configureCarePathwayFixture();
        $this->seedCarePathwayRawFixture();
        app(CatalogImportService::class)->adopt(1, 'test-data-steward');
        config([
            'rounds.enabled' => true,
            'home_hospital.enabled' => true,
            'services.arena.enabled' => true,
            'care-pathways.demo.enabled' => true,
            'care-pathways.governance_enabled' => true,
            'nightingale.enabled' => true,
            'nightingale.features.messaging' => true,
            'nightingale.staff_messaging.enabled' => true,
            'nightingale.staff_messaging.governance_status' => 'approved',
        ]);
    }

    public function test_every_destination_opens_for_an_account_that_sees_it(): void
    {
        $this->assertMenuMatchesServer('super_admin', $this->destinations());
    }

    public function test_every_role_that_orders_the_menu_is_an_account_or_workforce_role(): void
    {
        $named = json_decode((string) file_get_contents(base_path('tests/Fixtures/json/navigation-priority-roles.json')), true, flags: JSON_THROW_ON_ERROR);
        $workforce = array_keys((require config_path('hospital/staff-roles.php'))['staff_roles']);

        $this->assertNotEmpty($workforce);
        $this->assertSame([], array_values(array_diff($named, array_keys(config('authorization.role_capabilities')), $workforce)));
    }

    #[DataProvider('roles')]
    public function test_gated_destinations_match_the_menu(string $role): void
    {
        $this->assertMenuMatchesServer($role, array_filter($this->destinations(), $this->isRoleGated(...)));
    }

    /** @return array<string, array{string}> */
    public static function roles(): array
    {
        $config = require dirname(__DIR__, 3).'/config/authorization.php';
        $roles = ['unmapped_role', ...array_keys($config['role_capabilities'])];

        return array_combine($roles, array_map(fn (string $role): array => [$role], $roles));
    }

    public function test_disabled_features_hide_their_destinations_and_close_their_routes(): void
    {
        config([
            'rounds.enabled' => false,
            'home_hospital.enabled' => false,
            'services.arena.enabled' => false,
            'care-pathways.demo.enabled' => false,
            'care-pathways.governance_enabled' => false,
            'nightingale.staff_messaging.enabled' => false,
        ]);

        $this->assertMenuMatchesServer('super_admin', array_filter(
            $this->destinations(),
            fn (array $destination): bool => $destination['features'] !== [],
        ));
    }

    /** @param  array<array-key, array<string, mixed>>  $destinations */
    private function assertMenuMatchesServer(string $role, array $destinations): void
    {
        $this->actingAs(User::factory()->create(['role' => $role, 'is_active' => true, 'must_change_password' => false]));
        $shared = $this->get('/profile')->viewData('page')['props'];

        $mismatches = [];
        foreach ($destinations as $destination) {
            $shown = $this->isShown($destination, $shared);
            $status = $this->get($destination['href'])->status();
            if ($shown !== ($status < 400)) {
                $mismatches[] = sprintf('%s is %s but answers %d', $destination['href'], $shown ? 'shown' : 'hidden', $status);
            }
        }

        $this->assertSame([], $mismatches, "Menu and server disagree for {$role}.");
    }

    /**
     * Mirrors isDomainVisible and isLeafVisible in navigationConfig.ts.
     *
     * @param  array<string, mixed>  $destination
     * @param  array<string, mixed>  $shared
     */
    private function isShown(array $destination, array $shared): bool
    {
        return collect($destination['features'])->every(fn (string $feature): bool => $shared['features'][$feature] ?? false)
            && collect($destination['capabilities'])->every(fn (string $capability): bool => $shared['auth']['can'][$capability] ?? false);
    }

    /** @param  array<string, mixed>  $destination */
    private function isRoleGated(array $destination): bool
    {
        return $destination['capabilities'] !== [];
    }

    /** @return list<array<string, mixed>> */
    private function destinations(): array
    {
        return json_decode((string) file_get_contents(base_path('tests/Fixtures/json/navigation-destinations.json')), true, flags: JSON_THROW_ON_ERROR);
    }
}
