<?php

namespace App\Http\Controllers\Safety;

use App\Http\Controllers\Controller;
use App\Services\Safety\DischargeAndFamilyBridgeService;
use App\Services\Safety\HandoffAndHuddleService;
use App\Services\Safety\HarmPreventionService;
use App\Services\Safety\HealthEquityService;
use App\Services\Safety\HroLearningAndPssmService;
use App\Services\Safety\InpatientDeteriorationService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SafetyWorkspaceController extends Controller
{
    public function __construct(
        private readonly HarmPreventionService $harmPrevention,
        private readonly HandoffAndHuddleService $handoffsAndHuddles,
        private readonly InpatientDeteriorationService $deterioration,
        private readonly HroLearningAndPssmService $hroAndPssm,
        private readonly HealthEquityService $healthEquity,
        private readonly DischargeAndFamilyBridgeService $dischargeBridge,
    ) {}

    public function harmPrevention(Request $request): Response
    {
        $unitId = $request->query('unit_id');

        return Inertia::render('Safety/HarmPrevention', [
            'initialBoard' => $this->harmPrevention->board(is_numeric($unitId) ? (int) $unitId : null),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }

    public function handoffsAndHuddles(Request $request): Response
    {
        $unitId = $request->query('unit_id');

        return Inertia::render('Safety/HandoffsAndHuddles', [
            'initialWorkspace' => $this->handoffsAndHuddles->workspace(is_numeric($unitId) ? (int) $unitId : null),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }

    public function deterioration(Request $request): Response
    {
        $unitId = $request->query('unit_id');

        return Inertia::render('Safety/Deterioration', [
            'initialBoard' => $this->deterioration->board(is_numeric($unitId) ? (int) $unitId : null),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }

    public function hroAndPssm(Request $request): Response
    {
        $unitId = $request->query('unit_id');
        $year = $request->query('year');

        return Inertia::render('Safety/HroAndPssm', [
            'initialWorkspace' => $this->hroAndPssm->workspace(
                is_numeric($unitId) ? (int) $unitId : null,
                is_numeric($year) ? (int) $year : null,
            ),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }

    public function healthEquity(Request $request): Response
    {
        $unitId = $request->query('unit_id');

        return Inertia::render('Safety/HealthEquity', [
            'initialLens' => $this->healthEquity->lens(is_numeric($unitId) ? (int) $unitId : null),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }

    public function dischargeAndFamilyBridge(Request $request): Response
    {
        $unitId = $request->query('unit_id');

        return Inertia::render('Safety/DischargeAndFamilyBridge', [
            'initialWorkspace' => $this->dischargeBridge->workspace(is_numeric($unitId) ? (int) $unitId : null),
            'canManageSafety' => (bool) $request->user()?->can('manageClinicalSafety'),
        ]);
    }
}
