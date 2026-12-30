<?php

namespace App\Http\Controllers\Admin;

use App\Authorization\Capability;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateBrandProfileRequest;
use App\Models\Org\BrandProfile;
use App\Models\Org\Facility;
use App\Models\Org\Organization;
use App\Services\Audit\UserAuditRecorder;
use App\Services\Authorization\RoleCapabilityService;
use App\Services\Branding\BrandAccentService;
use App\Services\Branding\BrandAssetStore;
use App\Services\Branding\BrandingResolver;
use App\Services\Branding\SvgSanitizer;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/**
 * Hospital branding: a profile per organization with an optional facility
 * override. Brand is decoration with a fixed boundary (logo area, sign-in,
 * header accent, active navigation marker, report headers); it never reaches
 * status colours, charts, buttons, focus, text or surfaces.
 */
class BrandingController extends Controller
{
    public function __construct(
        private readonly BrandingResolver $resolver,
        private readonly BrandAccentService $accents,
        private readonly BrandAssetStore $assets,
        private readonly UserAuditRecorder $audit,
        private readonly RoleCapabilityService $authorization,
    ) {}

    public function index(Request $request): Response
    {
        $profiles = BrandProfile::query()->get();

        return Inertia::render('Admin/Branding', [
            'organizations' => Organization::query()->orderBy('name')
                ->get(['organization_id', 'name'])
                ->map(fn (Organization $organization): array => [
                    'id' => (int) $organization->organization_id,
                    'name' => (string) $organization->name,
                ])->values()->all(),
            'facilities' => Facility::query()->where('is_active', true)->orderBy('facility_name')
                ->get(['facility_id', 'organization_id', 'facility_name'])
                ->map(fn (Facility $facility): array => [
                    'id' => (int) $facility->facility_id,
                    'organizationId' => (int) $facility->organization_id,
                    'name' => (string) $facility->facility_name,
                ])->values()->all(),
            'profiles' => $profiles->map(fn (BrandProfile $profile): array => $this->presentProfile($profile))->values()->all(),
            'limits' => [
                'rasterBytes' => BrandAssetStore::MAX_RASTER_BYTES,
                'svgBytes' => SvgSanitizer::MAX_BYTES,
                'maxDimension' => BrandAssetStore::MAX_DIMENSION,
                'minContrast' => BrandAccentService::MIN_CONTRAST,
            ],
            'canManage' => $this->authorization->allows($request->user(), Capability::ManageEnterpriseSetup),
        ]);
    }

    public function preview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'brand_color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);

        return response()->json($this->accents->derive($validated['brand_color'] ?? null));
    }

    public function update(UpdateBrandProfileRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $organizationId = (int) $validated['organization_id'];
        $facilityId = isset($validated['facility_id']) ? (int) $validated['facility_id'] : null;

        try {
            $profile = $this->save($request, $validated, $organizationId, $facilityId);
        } catch (UniqueConstraintViolationException) {
            // Two people saved the first branding for this scope at once.
            throw ValidationException::withMessages([
                'form' => 'Someone else saved branding for this hospital at the same moment. Reload the page and try again.',
            ]);
        }

        return response()->json(['profile' => $this->presentProfile($profile->refresh())]);
    }

    /** @param array<string, mixed> $validated */
    private function save(UpdateBrandProfileRequest $request, array $validated, int $organizationId, ?int $facilityId): BrandProfile
    {
        return DB::transaction(function () use ($request, $validated, $organizationId, $facilityId): BrandProfile {
            $profile = BrandProfile::query()
                ->where('organization_id', $organizationId)
                ->when($facilityId === null, fn ($query) => $query->whereNull('facility_id'))
                ->when($facilityId !== null, fn ($query) => $query->where('facility_id', $facilityId))
                ->lockForUpdate()
                ->first()
                ?? new BrandProfile(['organization_id' => $organizationId, 'facility_id' => $facilityId]);

            $created = ! $profile->exists;
            $profile->fill([
                'display_name' => $this->blankToNull($validated['display_name'] ?? null),
                'brand_color' => $this->normalizeHex($validated['brand_color'] ?? null),
                'secondary_color' => $this->normalizeHex($validated['secondary_color'] ?? null),
                'updated_by_user_id' => $request->user()?->getKey(),
            ]);
            $changed = array_values(array_diff(array_keys($profile->getDirty()), ['updated_by_user_id']));
            $profile->save();

            $assetsChanged = false;
            foreach (BrandProfile::SLOTS as $slot) {
                if ($request->hasFile($slot)) {
                    try {
                        $stored = $this->assets->store($profile, $slot, $request->file($slot));
                    } catch (RuntimeException $exception) {
                        throw ValidationException::withMessages([$slot => $exception->getMessage()]);
                    }
                    $profile->setAttribute("{$slot}_path", $stored['path']);
                    $profile->setAttribute("{$slot}_mime", $stored['mime']);
                    $changed[] = $slot;
                    $assetsChanged = true;
                } elseif ($request->boolean("remove_{$slot}") && $profile->hasAsset($slot)) {
                    // The stored file is left on disk so a reset can be undone.
                    $profile->setAttribute("{$slot}_path", null);
                    $profile->setAttribute("{$slot}_mime", null);
                    $changed[] = $slot;
                    $assetsChanged = true;
                }
            }

            if ($assetsChanged) {
                $profile->asset_version = (int) $profile->asset_version + 1;
                $profile->save();
            }

            $this->audit->record(
                $created ? 'administration.branding.created' : 'administration.branding.updated',
                'administration',
                'success',
                [
                    'request' => $request,
                    'target_type' => 'brand_profile',
                    'target_id' => (string) $profile->getKey(),
                    'metadata' => array_filter([
                        'organization_id' => $organizationId,
                        'facility_id' => $facilityId,
                        'changed_fields' => $changed,
                    ], fn (mixed $value): bool => $value !== null),
                ],
            );

            return $profile;
        });
    }

    public function destroy(Request $request, BrandProfile $profile): JsonResponse
    {
        DB::transaction(function () use ($request, $profile): void {
            // Soft delete: the row and its files stay, so a reset is reversible.
            $profile->delete();

            $this->audit->record('administration.branding.reset', 'administration', 'success', [
                'request' => $request,
                'target_type' => 'brand_profile',
                'target_id' => (string) $profile->getKey(),
                'metadata' => array_filter([
                    'organization_id' => (int) $profile->organization_id,
                    'facility_id' => $profile->facility_id,
                ], fn (mixed $value): bool => $value !== null),
            ]);
        });

        return response()->json(['reset' => true]);
    }

    /** Serves a stored logo. Public, because the sign-in page shows it. */
    public function asset(string $profile, string $slot): HttpResponse
    {
        // Looked up here, not by route binding: this route runs without the
        // web middleware group so that it sets no session or cookie.
        $profile = BrandProfile::query()->findOrFail((int) $profile);
        $slot = str_replace('-', '_', $slot);
        abort_unless(in_array($slot, BrandProfile::SLOTS, true), 404);

        $contents = $this->assets->contents($profile, $slot);
        abort_if($contents === null, 404);

        return response($contents, 200, [
            'Content-Type' => (string) $profile->getAttribute("{$slot}_mime"),
            'X-Content-Type-Options' => 'nosniff',
            // If the file is ever opened directly rather than through <img>,
            // it still cannot run script or load anything.
            'Content-Security-Policy' => "default-src 'none'; style-src 'unsafe-inline'; sandbox",
            'Content-Disposition' => 'inline; filename="logo"',
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }

    /** @return array<string, mixed> */
    private function presentProfile(BrandProfile $profile): array
    {
        return [
            'id' => (int) $profile->getKey(),
            'organizationId' => (int) $profile->organization_id,
            'facilityId' => $profile->facility_id,
            'displayName' => $profile->display_name,
            'brandColor' => $profile->brand_color,
            'secondaryColor' => $profile->secondary_color,
            'logos' => [
                'light' => $this->resolver->assetUrl($profile, 'logo_light'),
                'dark' => $this->resolver->assetUrl($profile, 'logo_dark'),
                'mark' => $this->resolver->assetUrl($profile, 'mark'),
            ],
            'derived' => $this->accents->derive($profile->brand_color),
            'updatedAtIso' => $profile->updated_at?->toIso8601String(),
        ];
    }

    private function normalizeHex(mixed $value): ?string
    {
        return BrandAccentService::isHex($value) ? strtolower((string) $value) : null;
    }

    private function blankToNull(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : '';

        return $value === '' ? null : $value;
    }
}
