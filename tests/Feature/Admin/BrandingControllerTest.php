<?php

namespace Tests\Feature\Admin;

use App\Models\Audit\UserEvent;
use App\Models\Org\BrandProfile;
use App\Models\Org\Facility;
use App\Models\Org\Organization;
use App\Models\User;
use App\Services\Branding\BrandAssetStore;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

final class BrandingControllerTest extends TestCase
{
    use RefreshDatabase;

    private Organization $organization;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(BrandAssetStore::DISK);

        $this->organization = Organization::query()->create([
            'organization_key' => 'BRAND_TEST_ORG',
            'name' => 'Fictional Health',
            'kind' => 'idn',
        ]);
        $this->facility = Facility::query()->create([
            'organization_id' => $this->organization->organization_id,
            'facility_key' => 'BRAND_TEST_FACILITY',
            'facility_name' => 'Fictional General',
            'idn_role' => 'community_hospital',
            'review_status' => 'client_verified',
            'is_active' => true,
        ]);
        config(['hospital.default_facility' => 'BRAND_TEST_FACILITY']);
    }

    public function test_reading_needs_the_view_capability_and_changing_needs_the_manage_capability(): void
    {
        $plain = $this->user('user');
        $viewer = $this->user('auditor');
        $manager = $this->user('ops_leader');

        $this->actingAs($plain)->get('/admin/branding')->assertForbidden();
        $this->actingAs($plain)->postJson('/admin/branding', $this->payload())->assertForbidden();

        $this->actingAs($viewer)->get('/admin/branding')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Branding')
                ->where('canManage', false)
                ->has('organizations', 1)
                ->has('facilities', 1)
                ->has('profiles', 0));
        $this->actingAs($viewer)->postJson('/admin/branding', $this->payload())->assertForbidden();
        $this->assertSame(0, BrandProfile::query()->count());

        $this->actingAs($manager)->get('/admin/branding')
            ->assertInertia(fn (Assert $page) => $page->where('canManage', true));
    }

    public function test_guests_cannot_reach_the_admin_endpoints(): void
    {
        $this->get('/admin/branding')->assertRedirect();
        $this->post('/admin/branding', $this->payload())->assertRedirect();
        $this->assertSame(0, BrandProfile::query()->count());
    }

    public function test_saving_a_brand_stores_it_audits_it_and_shares_it_with_every_page(): void
    {
        $manager = $this->user('ops_leader');

        $response = $this->actingAs($manager)->post('/admin/branding', [
            ...$this->payload(['brand_color' => '#1F3A93', 'display_name' => '  Fictional Health  ']),
            'logo_light' => UploadedFile::fake()->createWithContent('logo.svg', $this->svg()),
        ], ['Accept' => 'application/json']);

        $response->assertOk()
            ->assertJsonPath('profile.brandColor', '#1f3a93')
            ->assertJsonPath('profile.displayName', 'Fictional Health')
            ->assertJsonPath('profile.derived.light.origin', 'brand');

        $profile = BrandProfile::query()->sole();
        $this->assertNull($profile->facility_id);
        $this->assertSame('image/svg+xml', $profile->logo_light_mime);
        $this->assertSame(1, $profile->asset_version);
        Storage::disk(BrandAssetStore::DISK)->assertExists($profile->logo_light_path);

        $event = UserEvent::query()->where('action', 'administration.branding.created')->sole();
        $this->assertSame('brand_profile', $event->target_type);
        $this->assertSame((string) $profile->getKey(), $event->target_id);
        $this->assertSame($manager->getKey(), $event->actor_user_id);
        $this->assertContains('brand_color', $event->metadata['changed_fields']);
        $this->assertContains('logo_light', $event->metadata['changed_fields']);

        $this->actingAs($manager)->get('/admin/branding')
            ->assertInertia(fn (Assert $page) => $page
                ->where('branding.isDefault', false)
                ->where('branding.displayName', 'Fictional Health')
                ->where('branding.accent.applies', true)
                ->where('branding.accent.light', '#1f3a93')
                ->where('branding.logos.dark', null)
                ->where('branding.logos.light', fn (string $url): bool => str_starts_with($url, "/branding/{$profile->getKey()}/logo-light")));
    }

    public function test_a_facility_override_wins_over_the_organization_profile(): void
    {
        $manager = $this->user('ops_leader');

        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => '#1f3a93']))->assertOk();
        $this->actingAs($manager)->postJson('/admin/branding', $this->payload([
            'facility_id' => $this->facility->facility_id,
            'brand_color' => '#6d2f9c',
            'display_name' => 'Fictional General',
        ]))->assertOk();

        $this->assertSame(2, BrandProfile::query()->count());
        $this->actingAs($manager)->get('/admin/branding')
            ->assertInertia(fn (Assert $page) => $page
                ->where('branding.displayName', 'Fictional General')
                ->where('branding.brandColor', '#6d2f9c'));
    }

    public function test_a_brand_near_a_status_colour_keeps_a_neutral_accent(): void
    {
        $manager = $this->user('ops_leader');

        $this->actingAs($manager)->postJson('/admin/branding/preview', ['brand_color' => '#c8102e'])
            ->assertOk()
            ->assertJsonPath('dark.origin', 'neutral')
            ->assertJsonPath('light.origin', 'neutral')
            ->assertJsonPath('warnings.0.code', 'near_status');

        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => '#c8102e']))->assertOk();
        $this->actingAs($manager)->get('/admin/branding')
            ->assertInertia(fn (Assert $page) => $page
                ->where('branding.brandColor', '#c8102e')
                ->where('branding.accent.dark', '#637f9e')
                ->where('branding.accent.light', '#687e97'));
    }

    public function test_invalid_input_is_rejected_and_nothing_is_stored(): void
    {
        $manager = $this->user('ops_leader');
        $other = Organization::query()->create(['organization_key' => 'BRAND_OTHER_ORG', 'name' => 'Other', 'kind' => 'idn']);

        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => 'red']))
            ->assertUnprocessable()->assertJsonValidationErrors('brand_color');
        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => '#12345g']))
            ->assertUnprocessable()->assertJsonValidationErrors('brand_color');
        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['display_name' => str_repeat('a', 121)]))
            ->assertUnprocessable()->assertJsonValidationErrors('display_name');
        // A facility from another organization cannot be branded through this one.
        $this->actingAs($manager)->postJson('/admin/branding', [
            'organization_id' => $other->organization_id,
            'facility_id' => $this->facility->facility_id,
        ])->assertUnprocessable()->assertJsonValidationErrors('facility_id');

        $this->assertSame(0, BrandProfile::query()->count());
    }

    public function test_files_are_judged_by_content_not_by_name(): void
    {
        $manager = $this->user('ops_leader');
        $post = fn (UploadedFile $file) => $this->actingAs($manager)->post(
            '/admin/branding',
            [...$this->payload(), 'logo_light' => $file],
            ['Accept' => 'application/json'],
        );

        // A script named like an image.
        $post(UploadedFile::fake()->createWithContent('logo.png', '<?php echo 1;'))
            ->assertUnprocessable()->assertJsonValidationErrors('logo_light');
        // HTML named like an SVG.
        $post(UploadedFile::fake()->createWithContent('logo.svg', '<html><script>alert(1)</script></html>'))
            ->assertUnprocessable()->assertJsonValidationErrors('logo_light');
        // Over the size limit.
        $post(UploadedFile::fake()->create('logo.png', 2048, 'image/png'))
            ->assertUnprocessable()->assertJsonValidationErrors('logo_light');

        // A failed upload rolls the whole save back, including the profile row.
        $this->assertSame(0, BrandProfile::query()->count());
        $this->assertSame([], Storage::disk(BrandAssetStore::DISK)->allFiles());
    }

    public function test_an_uploaded_svg_is_stored_without_its_script_and_served_locked_down(): void
    {
        $manager = $this->user('ops_leader');
        $hostile = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><rect width="10" height="10" fill="#123456" onclick="alert(2)"/></svg>';

        $this->actingAs($manager)->post(
            '/admin/branding',
            [...$this->payload(), 'mark' => UploadedFile::fake()->createWithContent('mark.svg', $hostile)],
            ['Accept' => 'application/json'],
        )->assertOk();

        $profile = BrandProfile::query()->sole();
        auth()->logout();

        // Public: the sign-in page shows it before anyone is signed in.
        $response = $this->get("/branding/{$profile->getKey()}/mark")->assertOk();
        $response->assertHeader('Content-Type', 'image/svg+xml');
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $policies = $response->headers->all('content-security-policy');
        $this->assertContains("default-src 'none'; style-src 'unsafe-inline'; sandbox", $policies);
        // The site-wide policy is still sent alongside it.
        $this->assertCount(2, $policies);
        // A public, cacheable image starts no session and sets no cookie.
        $this->assertSame([], $response->headers->getCookies());
        $this->assertStringContainsString('public', (string) $response->headers->get('Cache-Control'));
        $this->assertStringNotContainsString('script', $response->getContent());
        $this->assertStringNotContainsString('onclick', $response->getContent());
        $this->assertStringContainsString('#123456', $response->getContent());

        $this->get("/branding/{$profile->getKey()}/logo-dark")->assertNotFound();
        $this->get("/branding/{$profile->getKey()}/secrets")->assertNotFound();
        $this->get('/branding/999999/mark')->assertNotFound();
    }

    public function test_a_raster_logo_is_re_encoded_as_png(): void
    {
        $manager = $this->user('ops_leader');

        $this->actingAs($manager)->post(
            '/admin/branding',
            [...$this->payload(), 'logo_dark' => UploadedFile::fake()->image('wide.jpg', 1200, 80)],
            ['Accept' => 'application/json'],
        )->assertOk();

        $profile = BrandProfile::query()->sole();
        $this->assertSame('image/png', $profile->logo_dark_mime);
        $size = getimagesizefromstring(Storage::disk(BrandAssetStore::DISK)->get($profile->logo_dark_path));
        $this->assertSame([1200, 80], [$size[0], $size[1]]);
    }

    public function test_reset_returns_to_the_default_identity_keeps_the_record_and_is_audited(): void
    {
        $manager = $this->user('ops_leader');
        $viewer = $this->user('auditor');
        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => '#1f3a93']))->assertOk();
        $profile = BrandProfile::query()->sole();

        $this->actingAs($viewer)->deleteJson("/admin/branding/{$profile->getKey()}")->assertForbidden();
        $this->actingAs($manager)->deleteJson("/admin/branding/{$profile->getKey()}")->assertOk();

        $this->assertSame(0, BrandProfile::query()->count());
        $this->assertSame(1, BrandProfile::withTrashed()->count());
        $this->assertSame(1, UserEvent::query()->where('action', 'administration.branding.reset')->count());

        $this->actingAs($manager)->get('/admin/branding')
            ->assertInertia(fn (Assert $page) => $page
                ->where('branding.isDefault', true)
                ->where('branding.accent.applies', false)
                ->where('branding.logos.light', null));

        // A new profile can be saved after a reset.
        $this->actingAs($manager)->postJson('/admin/branding', $this->payload(['brand_color' => '#6d2f9c']))->assertOk();
        $this->assertSame(1, BrandProfile::query()->count());
    }

    private function user(string $role): User
    {
        return User::factory()->create(['role' => $role, 'is_active' => true, 'must_change_password' => false]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return ['organization_id' => $this->organization->organization_id, ...$overrides];
    }

    private function svg(): string
    {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 32"><rect width="120" height="32" fill="#1f3a93"/></svg>';
    }
}
