<?php

namespace App\Services\Branding;

use InvalidArgumentException;

/**
 * Turns one hospital brand colour into the accent each theme may show.
 *
 * The accent is decoration (header line, active navigation marker), so it has
 * to hold 3:1 against the surface it sits on, and it must never read as a
 * status colour. When a brand colour is too close to a status hue the accent
 * falls back to neutral and the colour stays in the logo only.
 */
final class BrandAccentService
{
    public const MIN_CONTRAST = 3.0;

    /** The surfaces the accent is drawn against, per theme (top bar, canvas). */
    private const SURFACES = [
        'dark' => ['#111822', '#0b1017'],
        'light' => ['#f2f5f9', '#e8edf3'],
    ];

    private const NEUTRAL = [
        'dark' => '#637f9e',
        'light' => '#687e97',
    ];

    /**
     * Hue bands (degrees) reserved for status. A band that wraps past 360 is
     * written with from > to.
     */
    private const STATUS_HUES = [
        'critical' => ['from' => 325.0, 'to' => 15.0, 'label' => 'Critical'],
        'warning' => ['from' => 20.0, 'to' => 58.0, 'label' => 'Caution'],
        'success' => ['from' => 95.0, 'to' => 175.0, 'label' => 'Optimal'],
        'info' => ['from' => 188.0, 'to' => 210.0, 'label' => 'Information'],
    ];

    /** Below this chroma a colour reads as grey, whatever its hue. */
    private const MIN_STATUS_CHROMA = 0.25;

    public static function isHex(mixed $value): bool
    {
        return is_string($value) && preg_match('/^#[0-9a-fA-F]{6}$/', $value) === 1;
    }

    /**
     * @return array{
     *     source: string|null,
     *     dark: array{accent: string, origin: string, contrast: float},
     *     light: array{accent: string, origin: string, contrast: float},
     *     warnings: list<array{code: string, theme: string|null, message: string}>
     * }
     */
    public function derive(?string $brandColor): array
    {
        if ($brandColor === null) {
            return [
                'source' => null,
                'dark' => $this->neutral('dark', 'default'),
                'light' => $this->neutral('light', 'default'),
                'warnings' => [],
            ];
        }

        if (! self::isHex($brandColor)) {
            throw new InvalidArgumentException('Brand colour must be a six-digit hex value.');
        }

        $source = strtolower($brandColor);
        $warnings = [];
        $result = ['source' => $source];

        foreach (['dark', 'light'] as $theme) {
            $adjusted = $this->fitContrast($source, $theme);
            $status = $this->nearestStatus($adjusted);

            if ($status !== null) {
                $result[$theme] = $this->neutral($theme, 'neutral');
                $warnings[] = [
                    'code' => 'near_status',
                    'theme' => $theme,
                    'message' => sprintf(
                        'In the %s theme this colour is too close to the %s status colour. The accent stays neutral there and the colour shows in the logo only.',
                        $theme,
                        self::STATUS_HUES[$status]['label'],
                    ),
                ];

                continue;
            }

            $result[$theme] = [
                'accent' => $adjusted,
                'origin' => $adjusted === $source ? 'brand' : 'adjusted',
                'contrast' => round($this->worstContrast($adjusted, $theme), 2),
            ];

            if ($adjusted !== $source) {
                $warnings[] = [
                    'code' => 'adjusted',
                    'theme' => $theme,
                    'message' => sprintf(
                        'The colour was %s for the %s theme so it stays visible against the background.',
                        $theme === 'dark' ? 'lightened' : 'darkened',
                        $theme,
                    ),
                ];
            }
        }

        $result['warnings'] = $warnings;

        return $result;
    }

    public function contrast(string $a, string $b): float
    {
        $la = $this->luminance($a);
        $lb = $this->luminance($b);

        return (max($la, $lb) + 0.05) / (min($la, $lb) + 0.05);
    }

    /** @return array{accent: string, origin: string, contrast: float} */
    private function neutral(string $theme, string $origin): array
    {
        return [
            'accent' => self::NEUTRAL[$theme],
            'origin' => $origin,
            'contrast' => round($this->worstContrast(self::NEUTRAL[$theme], $theme), 2),
        ];
    }

    private function worstContrast(string $hex, string $theme): float
    {
        return min(array_map(fn (string $surface): float => $this->contrast($hex, $surface), self::SURFACES[$theme]));
    }

    /** Move lightness toward white (dark theme) or black (light theme) until 3:1 holds. */
    private function fitContrast(string $hex, string $theme): string
    {
        if ($this->worstContrast($hex, $theme) >= self::MIN_CONTRAST) {
            return $hex;
        }

        [$h, $s, $l] = $this->toHsl($hex);
        $step = $theme === 'dark' ? 0.01 : -0.01;

        for ($i = 0; $i < 100; $i++) {
            $l = max(0.0, min(1.0, $l + $step));
            $candidate = $this->fromHsl($h, $s, $l);
            if ($this->worstContrast($candidate, $theme) >= self::MIN_CONTRAST) {
                return $candidate;
            }
        }

        return self::NEUTRAL[$theme];
    }

    private function nearestStatus(string $hex): ?string
    {
        [$r, $g, $b] = $this->toRgb($hex);
        $chroma = (max($r, $g, $b) - min($r, $g, $b)) / 255;
        if ($chroma < self::MIN_STATUS_CHROMA) {
            return null;
        }

        [$hue] = $this->toHsl($hex);
        foreach (self::STATUS_HUES as $status => $band) {
            $inside = $band['from'] <= $band['to']
                ? ($hue >= $band['from'] && $hue <= $band['to'])
                : ($hue >= $band['from'] || $hue <= $band['to']);
            if ($inside) {
                return $status;
            }
        }

        return null;
    }

    private function luminance(string $hex): float
    {
        $channels = array_map(function (int $channel): float {
            $value = $channel / 255;

            return $value <= 0.03928 ? $value / 12.92 : (($value + 0.055) / 1.055) ** 2.4;
        }, $this->toRgb($hex));

        return 0.2126 * $channels[0] + 0.7152 * $channels[1] + 0.0722 * $channels[2];
    }

    /** @return array{0: int, 1: int, 2: int} */
    private function toRgb(string $hex): array
    {
        return [
            (int) hexdec(substr($hex, 1, 2)),
            (int) hexdec(substr($hex, 3, 2)),
            (int) hexdec(substr($hex, 5, 2)),
        ];
    }

    /** @return array{0: float, 1: float, 2: float} hue in degrees, saturation and lightness 0..1 */
    private function toHsl(string $hex): array
    {
        [$r, $g, $b] = array_map(fn (int $channel): float => $channel / 255, $this->toRgb($hex));
        $max = max($r, $g, $b);
        $min = min($r, $g, $b);
        $l = ($max + $min) / 2;
        $delta = $max - $min;

        if ($delta < 1e-9) {
            return [0.0, 0.0, $l];
        }

        $s = $delta / (1 - abs(2 * $l - 1));
        $h = match (true) {
            $max === $r => fmod(($g - $b) / $delta, 6),
            $max === $g => ($b - $r) / $delta + 2,
            default => ($r - $g) / $delta + 4,
        } * 60;

        return [$h < 0 ? $h + 360 : $h, min(1.0, $s), $l];
    }

    private function fromHsl(float $h, float $s, float $l): string
    {
        $c = (1 - abs(2 * $l - 1)) * $s;
        $x = $c * (1 - abs(fmod($h / 60, 2) - 1));
        $m = $l - $c / 2;

        [$r, $g, $b] = match (true) {
            $h < 60 => [$c, $x, 0.0],
            $h < 120 => [$x, $c, 0.0],
            $h < 180 => [0.0, $c, $x],
            $h < 240 => [0.0, $x, $c],
            $h < 300 => [$x, 0.0, $c],
            default => [$c, 0.0, $x],
        };

        return sprintf(
            '#%02x%02x%02x',
            (int) round(max(0, min(1, $r + $m)) * 255),
            (int) round(max(0, min(1, $g + $m)) * 255),
            (int) round(max(0, min(1, $b + $m)) * 255),
        );
    }
}
