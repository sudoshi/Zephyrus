<?php

declare(strict_types=1);

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The next person at a workstation must not be able to go Back into the last person's pages. */
final class SharedWorkstationTest extends TestCase
{
    use RefreshDatabase;

    public function test_signed_in_pages_are_not_stored_and_their_history_is_encrypted(): void
    {
        $this->actingAs(User::factory()->create(['must_change_password' => false]));

        $document = $this->get('/profile')->assertOk();
        $this->assertStringContainsString('no-store', (string) $document->headers->get('Cache-Control'));

        $visit = $this->get('/profile', ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) $document->viewData('page')['version']]);
        $visit->assertOk()->assertJsonPath('encryptHistory', true);
        $this->assertStringContainsString('no-store', (string) $visit->headers->get('Cache-Control'));
    }

    public function test_the_sign_in_page_keeps_its_ordinary_cache_policy(): void
    {
        $this->assertStringNotContainsString('no-store', (string) $this->get('/login')->headers->get('Cache-Control'));
    }
}
