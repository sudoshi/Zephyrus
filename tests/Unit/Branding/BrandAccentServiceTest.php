<?php

namespace Tests\Unit\Branding;

use App\Services\Branding\BrandAccentService;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class BrandAccentServiceTest extends TestCase
{
    private const SURFACES = [
        'dark' => ['#111822', '#0b1017'],
        'light' => ['#f2f5f9', '#e8edf3'],
    ];

    /** Fictional brands only; none is a real hospital's colour by intent. */
    public static function fictionalBrands(): array
    {
        return [
            'red' => ['#c8102e'],
            'green' => ['#00843d'],
            'very pale' => ['#f4f1e8'],
            'near black' => ['#0a0a0c'],
            'navy' => ['#1f3a93'],
            'purple' => ['#6d2f9c'],
            'sky' => ['#38bdf8'],
            'orange' => ['#e87722'],
            'white' => ['#ffffff'],
            'black' => ['#000000'],
            'mid grey' => ['#808080'],
        ];
    }

    #[DataProvider('fictionalBrands')]
    public function test_every_accent_holds_three_to_one_on_both_themes(string $brand): void
    {
        $service = new BrandAccentService;
        $derived = $service->derive($brand);

        foreach (self::SURFACES as $theme => $surfaces) {
            foreach ($surfaces as $surface) {
                $this->assertGreaterThanOrEqual(
                    BrandAccentService::MIN_CONTRAST,
                    $service->contrast($derived[$theme]['accent'], $surface),
                    "{$brand} on {$theme} {$surface}",
                );
            }
        }
    }

    public function test_red_and_green_brands_fall_back_to_neutral_and_say_why(): void
    {
        $service = new BrandAccentService;

        foreach (['#c8102e' => 'Critical', '#00843d' => 'Optimal', '#e87722' => 'Caution', '#38bdf8' => 'Information'] as $brand => $status) {
            $derived = $service->derive($brand);
            $this->assertSame('neutral', $derived['dark']['origin'], $brand);
            $this->assertSame('neutral', $derived['light']['origin'], $brand);
            $this->assertSame('#637f9e', $derived['dark']['accent']);
            $this->assertSame('#687e97', $derived['light']['accent']);
            $this->assertStringContainsString($status, $derived['warnings'][0]['message']);
            $this->assertSame('near_status', $derived['warnings'][0]['code']);
        }
    }

    public function test_near_black_is_lightened_for_dark_and_kept_for_light(): void
    {
        $derived = (new BrandAccentService)->derive('#0a0a0c');

        $this->assertSame('adjusted', $derived['dark']['origin']);
        $this->assertSame('brand', $derived['light']['origin']);
        $this->assertSame('#0a0a0c', $derived['light']['accent']);
    }

    public function test_very_pale_is_kept_for_dark_and_never_shown_pale_on_light(): void
    {
        $derived = (new BrandAccentService)->derive('#f4f1e8');

        $this->assertSame('brand', $derived['dark']['origin']);
        $this->assertNotSame('#f4f1e8', $derived['light']['accent']);
    }

    public function test_a_brand_clear_of_status_hues_is_used_as_given_where_it_passes(): void
    {
        $derived = (new BrandAccentService)->derive('#1F3A93');

        $this->assertSame('#1f3a93', $derived['source']);
        $this->assertSame('brand', $derived['light']['origin']);
        $this->assertSame('#1f3a93', $derived['light']['accent']);
        $this->assertSame('adjusted', $derived['dark']['origin']);
    }

    public function test_no_brand_gives_the_default_with_no_warnings(): void
    {
        $derived = (new BrandAccentService)->derive(null);

        $this->assertNull($derived['source']);
        $this->assertSame('default', $derived['dark']['origin']);
        $this->assertSame([], $derived['warnings']);
    }

    public function test_anything_but_six_digit_hex_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new BrandAccentService)->derive('red; background:url(x)');
    }
}
