<?php

namespace Tests\Feature\CarePathways;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

final class CarePathwayEmptyCatalogPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_menu_link_opens_an_empty_page_before_any_import(): void
    {
        config(['care-pathways.governance_enabled' => true]);

        $this->actingAs(User::factory()->create(['role' => 'data_steward']))
            ->get('/care-pathways/catalog')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('CarePathways/Catalog/Index')
                ->where('initialSummary', null)
                ->where('initialPathways', null));
    }
}
