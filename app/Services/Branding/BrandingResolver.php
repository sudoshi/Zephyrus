<?php

namespace App\Services\Branding;

use App\Models\Org\BrandProfile;
use App\Models\Org\Facility;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Resolves the branding a visitor sees: the facility override if there is
 * one, else the organization's profile, else the Zephyrus default.
 */
final class BrandingResolver
{
    public function __construct(private readonly BrandAccentService $accents) {}

    /**
     * Client contract. Never throws: branding is decoration and must not be
     * able to break a page.
     *
     * @return array<string, mixed>
     */
    public function clientContract(): array
    {
        try {
            // A savepoint keeps a failed lookup from poisoning an outer
            // PostgreSQL transaction.
            $profile = DB::transaction(fn (): ?BrandProfile => $this->effectiveProfile());
        } catch (Throwable $exception) {
            Log::warning('branding.resolve_failed', ['exception' => $exception::class]);
            $profile = null;
        }

        return $this->present($profile);
    }

    public function effectiveProfile(): ?BrandProfile
    {
        $facility = Facility::query()
            ->where('facility_key', (string) config('hospital.default_facility'))
            ->first(['facility_id', 'organization_id']);

        if ($facility === null) {
            return null;
        }

        return BrandProfile::query()
            ->where('organization_id', $facility->organization_id)
            ->where(fn ($query) => $query
                ->whereNull('facility_id')
                ->orWhere('facility_id', $facility->facility_id))
            // The facility override sorts ahead of the organization profile.
            ->orderByRaw('facility_id IS NULL')
            ->first();
    }

    /** @return array<string, mixed> */
    public function present(?BrandProfile $profile): array
    {
        $accent = $this->accents->derive($profile?->brand_color);

        return [
            'isDefault' => $profile === null,
            'displayName' => $profile?->display_name,
            'brandColor' => $profile?->brand_color,
            'secondaryColor' => $profile?->secondary_color,
            'accent' => [
                'dark' => $accent['dark']['accent'],
                'light' => $accent['light']['accent'],
                // With no brand set the shell keeps its own accent.
                'applies' => $profile?->brand_color !== null,
            ],
            'logos' => [
                'light' => $this->assetUrl($profile, 'logo_light'),
                'dark' => $this->assetUrl($profile, 'logo_dark'),
                'mark' => $this->assetUrl($profile, 'mark'),
            ],
        ];
    }

    public function assetUrl(?BrandProfile $profile, string $slot): ?string
    {
        if ($profile === null || ! $profile->hasAsset($slot)) {
            return null;
        }

        return route('branding.asset', [
            'profile' => $profile->getKey(),
            'slot' => str_replace('_', '-', $slot),
            'v' => $profile->asset_version,
        ], false);
    }
}
