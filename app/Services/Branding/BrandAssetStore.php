<?php

namespace App\Services\Branding;

use App\Models\Org\BrandProfile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Validates and stores a hospital logo. Files are checked by content, never
 * by the name or type the browser sent; SVG is sanitized and raster images
 * are re-encoded so nothing but pixels survives.
 */
final class BrandAssetStore
{
    public const DISK = 'local';

    public const MAX_RASTER_BYTES = 1_048_576;

    public const MAX_DIMENSION = 2400;

    private const RASTER_MIMES = ['image/png', 'image/jpeg', 'image/webp'];

    public function __construct(private readonly SvgSanitizer $svg) {}

    /**
     * @return array{path: string, mime: string}
     */
    public function store(BrandProfile $profile, string $slot, UploadedFile $file): array
    {
        if (! in_array($slot, BrandProfile::SLOTS, true)) {
            throw new RuntimeException('Unknown logo slot.');
        }

        if (! $file->isValid()) {
            throw new RuntimeException('The upload did not complete.');
        }

        $bytes = (string) file_get_contents($file->getRealPath());
        $mime = (string) (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes);

        if (in_array($mime, ['image/svg+xml', 'text/xml', 'application/xml', 'text/plain', 'text/html'], true)
            && preg_match('/<svg[\s>]/i', substr($bytes, 0, 4096)) === 1) {
            $contents = $this->svg->sanitize($bytes);
            $extension = 'svg';
            $storedMime = 'image/svg+xml';
        } elseif (in_array($mime, self::RASTER_MIMES, true)) {
            [$contents, $extension, $storedMime] = $this->raster($bytes, $mime);
        } else {
            throw new RuntimeException('Logos must be SVG, PNG, JPEG or WebP images.');
        }

        $path = sprintf('branding/%d/%s-%s.%s', $profile->getKey(), $slot, Str::lower(Str::random(16)), $extension);
        if (Storage::disk(self::DISK)->put($path, $contents) !== true) {
            throw new RuntimeException('The logo could not be saved. Try again, or contact support if it keeps failing.');
        }

        return ['path' => $path, 'mime' => $storedMime];
    }

    public function contents(BrandProfile $profile, string $slot): ?string
    {
        $path = $profile->getAttribute("{$slot}_path");
        if (! is_string($path) || ! str_starts_with($path, 'branding/') || ! Storage::disk(self::DISK)->exists($path)) {
            return null;
        }

        return Storage::disk(self::DISK)->get($path);
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function raster(string $bytes, string $mime): array
    {
        if (strlen($bytes) > self::MAX_RASTER_BYTES) {
            throw new RuntimeException('The image is larger than 1 MB.');
        }

        $size = @getimagesizefromstring($bytes);
        if ($size === false || $size[0] < 1 || $size[1] < 1) {
            throw new RuntimeException('The file is not a readable image.');
        }

        if ($size[0] > self::MAX_DIMENSION || $size[1] > self::MAX_DIMENSION) {
            throw new RuntimeException(sprintf('The image is larger than %d pixels on one side.', self::MAX_DIMENSION));
        }

        // Re-encode so metadata and anything appended to the file is dropped.
        // Without GD that cannot be done, so the upload is refused.
        if (! function_exists('imagecreatefromstring')) {
            throw new RuntimeException('This server cannot process PNG, JPEG or WebP logos. Upload an SVG instead.');
        }

        $image = @imagecreatefromstring($bytes);
        if ($image === false) {
            throw new RuntimeException('The file is not a readable image.');
        }

        imagealphablending($image, false);
        imagesavealpha($image, true);
        ob_start();
        imagepng($image, null, 9);
        $png = (string) ob_get_clean();

        return [$png, 'png', 'image/png'];
    }
}
