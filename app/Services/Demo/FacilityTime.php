<?php

namespace App\Services\Demo;

use App\Support\Hospital\HospitalManifest;
use Carbon\CarbonInterface;

final class FacilityTime
{
    public static function zone(): string
    {
        return app(HospitalManifest::class)->facility()['timezone'] ?? config('staffing.default_timezone');
    }

    public static function today(): string
    {
        return now(self::zone())->toDateString();
    }

    /** @return array{string,string} Shift and local date on which it began. */
    public static function shift(CarbonInterface $at): array
    {
        $local = $at->copy()->setTimezone(self::zone());
        foreach (config('staffing.shifts') as $name => $window) {
            $start = $window['starts_at'];
            $end = $window['ends_at'];
            $time = $local->format('H:i');
            if ($start < $end ? ($time >= $start && $time < $end) : ($time >= $start || $time < $end)) {
                return [$name, ($time < $start ? $local->subDay() : $local)->toDateString()];
            }
        }
        throw new \LogicException('Staffing windows leave an uncovered interval.');
    }
}
