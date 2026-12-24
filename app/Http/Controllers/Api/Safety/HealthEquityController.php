<?php

namespace App\Http\Controllers\Api\Safety;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use App\Services\Safety\HealthEquityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class HealthEquityController extends Controller
{
    public function __construct(private readonly HealthEquityService $service) {}

    public function index(Request $request): JsonResponse
    {
        $unitId = $request->query('unit_id');

        return response()->json([
            'data' => $this->service->lens(is_numeric($unitId) ? (int) $unitId : null),
        ]);
    }

    public function createPdsa(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'unit_id' => ['nullable', 'integer', Rule::exists(Unit::class, 'unit_id')],
            'owner' => ['nullable', 'string', 'max:120'],
            'objective' => ['required', 'string', 'max:1000'],
            'rationale' => ['nullable', 'string', 'max:2000'],
            'prediction' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => $this->service->createEquityPdsa($validated, $request->user()?->name),
        ], 201);
    }
}
