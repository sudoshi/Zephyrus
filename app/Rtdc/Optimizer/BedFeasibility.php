<?php

namespace App\Rtdc\Optimizer;

use App\Models\Bed;
use App\Models\BedRequest;
use App\Services\AcuityService;

/**
 * Hard-constraint clinical safety feasibility check (Phase 3c v2).
 *
 * Shared by the bed-assignment optimizer (recommend) and BedPlacementService
 * (accept). Enforces:
 *   1. Unit clinical capability type
 *   2. Isolation & typed isolation-class safety (Airborne AIIR negative pressure,
 *      Protective neutropenic positive pressure, Contact/Droplet)
 *   3. Typed room life-safety capabilities (telemetry, bariatric, ligature_safe,
 *      ventilator, dialysis_plumbing, ceiling_lift)
 *   4. Nurse-safety-to-accept (acuity- and staffing-adjusted nursing workload)
 */
class BedFeasibility
{
    public function __construct(private readonly AcuityService $acuity) {}

    /** @return string|null the violated hard constraint, or null if the bed is feasible for the request. */
    public function violation(BedRequest $req, Bed $bed): ?string
    {
        $unitType = $bed->unit->type;
        if ($req->required_unit_type !== 'any' && $unitType !== $req->required_unit_type) {
            return "capability: needs {$req->required_unit_type}, bed is {$unitType}";
        }

        $bedTags = array_map(
            static fn (mixed $tag): string => strtolower(trim((string) $tag)),
            is_array($bed->capability_tags) ? $bed->capability_tags : [],
        );

        $isolationClass = strtolower((string) ($req->isolation_class ?? 'none'));
        $isolationRequired = strtolower((string) ($req->isolation_required ?? 'none'));
        $effectiveIsolation = $isolationClass !== '' && $isolationClass !== 'none'
            ? $isolationClass
            : $isolationRequired;

        if ($effectiveIsolation !== '' && $effectiveIsolation !== 'none') {
            if (! $bed->isolation_capable) {
                return "isolation: needs {$effectiveIsolation}, bed not isolation-capable";
            }

            if ($effectiveIsolation === 'airborne' && ! $this->hasAnyTag($bedTags, ['airborne_aiir', 'negative_pressure']) && $bed->bed_type !== 'negative_pressure') {
                return 'isolation: airborne precautions require negative-pressure AIIR bed';
            }

            if ($effectiveIsolation === 'protective' && ! $this->hasAnyTag($bedTags, ['protective_env', 'positive_pressure'])) {
                return 'isolation: protective precautions require positive-pressure protective room';
            }
        }

        $requiredCapabilities = is_array($req->required_capabilities) ? $req->required_capabilities : [];
        foreach ($requiredCapabilities as $requiredCapability) {
            $cap = strtolower(trim((string) $requiredCapability));
            if ($cap === '') {
                continue;
            }
            if (! $this->bedSupportsCapability($bed, $bedTags, $cap)) {
                return "safety: bed lacks required clinical capability ({$cap})";
            }
        }

        if (! $this->acuity->canAccept($bed->unit_id, $req->acuity_tier)) {
            return 'safety: unit nursing workload cannot safely accept this acuity';
        }

        return null;
    }

    /** @param list<string> $bedTags */
    private function bedSupportsCapability(Bed $bed, array $bedTags, string $capability): bool
    {
        if (in_array($capability, $bedTags, true)) {
            return true;
        }

        // Support legacy bed_type values alongside canonical capability_tags.
        return match ($capability) {
            'bariatric' => $bed->bed_type === 'bariatric',
            'telemetry' => $bed->bed_type === 'telemetry' || in_array($bed->unit?->type, ['icu', 'step_down', 'telemetry'], true),
            'ventilator' => $bed->unit?->type === 'icu',
            default => false,
        };
    }

    /**
     * @param  list<string>  $haystack
     * @param  list<string>  $needles
     */
    private function hasAnyTag(array $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if (in_array($needle, $haystack, true)) {
                return true;
            }
        }

        return false;
    }
}
