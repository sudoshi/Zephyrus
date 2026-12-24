<?php

namespace App\Support\Operations;

use Carbon\CarbonInterface;

final class SourceFreshness
{
    /** Ordinary drift between the source, database, and application clocks. */
    private const SKEW_TOLERANCE_SECONDS = 300;

    /**
     * @return array{
     *   key:string,
     *   label:string,
     *   status:string,
     *   generated_at:string,
     *   last_observed_at:?string,
     *   age_minutes:?int,
     *   expected_cadence_minutes:int,
     *   stale_after_minutes:int,
     *   synthetic:bool,
     *   message:string
     * }
     */
    public static function make(
        string $key,
        string $label,
        ?CarbonInterface $lastObservedAt,
        int $expectedCadenceMinutes,
        int $staleAfterMinutes,
        bool $synthetic = false,
        bool $degraded = false,
    ): array {
        $ageSeconds = $lastObservedAt === null
            ? null
            : now()->getTimestamp() - $lastObservedAt->getTimestamp();
        // A future observation says nothing about the present, so its age is
        // withheld rather than clamped to zero and reported as current.
        $skewed = $ageSeconds !== null && $ageSeconds < -self::SKEW_TOLERANCE_SECONDS;
        $ageMinutes = $ageSeconds === null || $skewed
            ? null
            : max(0, (int) floor($ageSeconds / 60));

        $status = match (true) {
            $lastObservedAt === null => 'missing',
            $degraded, $skewed => 'degraded',
            $ageMinutes <= $expectedCadenceMinutes => 'fresh',
            $ageMinutes <= $staleAfterMinutes => 'aging',
            default => 'stale',
        };

        return [
            'key' => $key,
            'label' => $label,
            'status' => $status,
            'generated_at' => now()->toISOString(),
            'last_observed_at' => $lastObservedAt?->toISOString(),
            'age_minutes' => $ageMinutes,
            'expected_cadence_minutes' => $expectedCadenceMinutes,
            'stale_after_minutes' => $staleAfterMinutes,
            'synthetic' => $synthetic,
            'message' => $skewed
                ? "{$label} reports a time ahead of the server clock; its age cannot be confirmed."
                : self::message($status, $label, $ageMinutes),
        ];
    }

    private static function message(string $status, string $label, ?int $ageMinutes): string
    {
        return match ($status) {
            'fresh' => "{$label} is current.",
            'aging' => "{$label} is aging; the last observation was ".DurationFormatter::minutes($ageMinutes).' ago.',
            'stale' => "{$label} is stale; the last observation was ".DurationFormatter::minutes($ageMinutes).' ago.',
            'degraded' => "{$label} is degraded; values may be incomplete.",
            default => "{$label} has no observations.",
        };
    }
}
