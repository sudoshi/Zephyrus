<?php

declare(strict_types=1);

namespace App\Services\Ed;

use App\Support\Hospital\HospitalManifest;

/**
 * Demonstration values for ED board fields that prod.ed_visits does not record.
 *
 * Outside demo mode every method returns null and the boards say "Not recorded".
 * In demo mode a payload must list what it filled in as `simulatedFields`. Both
 * ED boards draw from here so that one visit never shows two complaints.
 */
class SimulatedEdDetail
{
    /** @var array<int, list<string>> */
    private const COMPLAINTS = [
        1 => ['Cardiac Arrest', 'Major Trauma', 'Respiratory Failure', 'Unresponsive'],
        2 => ['Chest Pain', 'Stroke Symptoms', 'Severe Dyspnea', 'Sepsis', 'Altered Mental Status'],
        3 => ['Abdominal Pain', 'Fever', 'Flank Pain', 'Severe Headache', 'Vomiting'],
        4 => ['Laceration', 'Minor Injury', 'Back Pain', 'Sprain', 'Ear Pain'],
        5 => ['Medication Refill', 'Suture Removal', 'Rash', 'Cold Symptoms', 'Dental Pain'],
    ];

    private const TRIAGE_ROOMS = ['Triage A', 'Triage B', 'Triage C', 'Fast Track 1', 'Fast Track 2'];

    /** Care area and bed count per ESI level. */
    private const TREATMENT_AREAS = [
        1 => ['Trauma', 4], 2 => ['Trauma', 4], 3 => ['Acute', 12], 4 => ['Fast Track', 8], 5 => ['Fast Track', 8],
    ];

    private const ORDERS = [
        'CBC + BMP', 'Troponin', 'CT head', 'Chest X-ray', 'IV fluids', 'Pain management', 'Wound care', 'Cardiac monitor',
    ];

    public function __construct(private readonly HospitalManifest $manifest) {}

    public function enabled(): bool
    {
        return (bool) config('demo.enabled');
    }

    /**
     * @param  list<string>  $fields
     * @return list<string>
     */
    public function label(array $fields): array
    {
        return $this->enabled() ? $fields : [];
    }

    public function complaint(int $visitId, ?int $esi): ?string
    {
        return $this->pick(self::COMPLAINTS[$esi ?? 3], $visitId, 'complaint');
    }

    public function triageRoom(int $visitId): ?string
    {
        return $this->pick(self::TRIAGE_ROOMS, $visitId, 'room');
    }

    public function treatmentRoom(int $visitId, ?int $esi): ?string
    {
        [$area, $beds] = self::TREATMENT_AREAS[$esi ?? 3];
        $bed = $this->pick(range(1, $beds), $visitId, 'room');

        return $bed === null ? null : sprintf('%s %02d', $area, $bed);
    }

    public function provider(int $visitId): ?string
    {
        return $this->pick($this->manifest->providerNames('emergency'), $visitId, 'md');
    }

    public function nurse(int $visitId): ?string
    {
        return $this->pick($this->manifest->nurseNames(), $visitId, 'rn');
    }

    /** @return list<string>|null */
    public function pendingOrders(int $visitId, string $status): ?array
    {
        if (! $this->enabled()) {
            return null;
        }

        return match ($status) {
            'Boarding', 'Admit Decision', 'Admitted' => ['Inpatient bed request', 'Admission orders'],
            'Discharge Ready' => ['Discharge instructions'],
            default => array_values(array_unique(array_map(
                fn (int $i): string => $this->pick(self::ORDERS, $visitId, 'order'.$i),
                array_slice([0, 1], 0, crc32('orders:'.$visitId) % 3),
            ))),
        };
    }

    /**
     * @template T
     *
     * @param  list<T>  $pool
     * @return T|null
     */
    private function pick(array $pool, int $visitId, string $salt): mixed
    {
        return $this->enabled() && $pool !== [] ? $pool[crc32($salt.':'.$visitId) % count($pool)] : null;
    }
}
