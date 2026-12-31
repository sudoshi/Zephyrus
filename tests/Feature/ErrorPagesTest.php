<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class ErrorPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_unknown_address_gets_the_app_not_found_page_with_a_way_back(): void
    {
        $this->actingAs(User::factory()->create(['must_change_password' => false]))
            ->get('/no-such-page')
            ->assertNotFound()
            ->assertSee('Page not found')
            ->assertSee('href="/dashboard"', false);
    }

    public function test_a_turned_off_feature_shows_a_page_to_people_and_json_to_api_clients(): void
    {
        config(['nightingale.enabled' => false]);
        $user = User::factory()->create(['must_change_password' => false]);

        $this->actingAs($user)
            ->get('/patient-communications')
            ->assertNotFound()
            ->assertSee('Page not found')
            ->assertDontSee('not_found');

        $this->actingAs($user)
            ->getJson('/patient-communications')
            ->assertNotFound()
            ->assertJsonPath('error.code', 'not_found');
    }

    #[DataProvider('pages')]
    public function test_each_error_page_says_what_happened_in_plain_words(int $code, string $title, string $href): void
    {
        $html = view("errors.{$code}")->render();

        $this->assertStringContainsString("Error {$code}", $html);
        $this->assertStringContainsString($title, $html);
        $this->assertStringContainsString("href=\"{$href}\"", $html);
    }

    /**
     * @return array<string, array{int, string, string}>
     */
    public static function pages(): array
    {
        return [
            'forbidden' => [403, 'have access to this page', '/dashboard'],
            'not found' => [404, 'Page not found', '/dashboard'],
            'expired' => [419, 'Your session expired', '/login'],
            'throttled' => [429, 'Too many requests', '/dashboard'],
            'server error' => [500, 'Something went wrong', '/dashboard'],
            'maintenance' => [503, 'temporarily unavailable', '/dashboard'],
        ];
    }
}
