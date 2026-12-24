<?php

namespace App\Http\Controllers\Evs;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use App\Services\Evs\EvsOperationsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EvsDashboardController extends Controller
{
    public function __construct(private readonly EvsOperationsService $evs) {}

    public function index(Request $request): Response
    {
        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation'])
            ->map(fn (Unit $u): array => [
                'unitId' => $u->unit_id,
                'name' => $u->name,
                'abbreviation' => $u->abbreviation,
            ])
            ->all();

        return Inertia::render('Evs/FlowBoard', [
            'initialOverview' => $this->evs->overview(),
            'turnaroundStats' => $this->evs->turnaroundStats(),
            'units' => $units,
            'canManageEvs' => (bool) $request->user()?->can('manageEvsOperations'),
        ]);
    }
}
