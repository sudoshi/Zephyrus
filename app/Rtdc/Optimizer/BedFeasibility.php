<?php

namespace App\Rtdc\Optimizer;

use App\Models\Bed;
use App\Models\BedRequest;
use App\Services\AcuityService;

/** The hard-constraint feasibility check, shared by the optimizer (recommend) and the placement service (accept). */
class BedFeasibility
{
    /** The unit types a bed request can ask for by name; "any" is limited to these. */
    private const INPATIENT_UNIT_TYPES = ['med_surg', 'icu', 'step_down'];

    public function __construct(private readonly AcuityService $acuity) {}

    /** @return string|null the violated hard constraint, or null if the bed is feasible for the request. */
    public function violation(BedRequest $req, Bed $bed): ?string
    {
        // A retired unit keeps its bed rows; they must never receive a patient.
        if ($bed->unit === null || $bed->unit->is_deleted) {
            return 'unit: bed belongs to a unit that is not in service';
        }
        $unitType = $bed->unit->type;
        // "Any" means any inpatient unit. Operating rooms, ED bays and home
        // slots are tracked as beds but are not places to admit a patient to.
        if ($req->required_unit_type === 'any' && ! in_array($unitType, self::INPATIENT_UNIT_TYPES, true)) {
            return "capability: {$unitType} is not an inpatient unit";
        }
        if ($req->required_unit_type !== 'any' && $unitType !== $req->required_unit_type) {
            return "capability: needs {$req->required_unit_type}, bed is {$unitType}";
        }
        if ($req->isolation_required !== 'none' && ! $bed->isolation_capable) {
            return "isolation: needs {$req->isolation_required}, bed not isolation-capable";
        }
        if (! $this->acuity->canAccept($bed->unit_id, $req->acuity_tier)) {
            return 'safety: unit nursing workload cannot safely accept this acuity';
        }

        return null;
    }
}
