<?php

namespace App\Http\Controllers\Api\Eddy;

use App\Http\Controllers\Controller;
use App\Services\Ops\Agents\AgentToolRegistry;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Read-only operational query tools for Eddy (chat + local agent loop).
 * Strictly dispatches through AgentToolRegistry and PHI-redacts all output.
 */
class EddyToolController extends Controller
{
    /** Mapping of Eddy tool names onto canonical AgentToolRegistry read-only tools. */
    public const ALLOWED_TOOLS = [
        'query_capacity_snapshot' => 'capacity.snapshot',
        'query_data_quality' => 'data_quality.summary',
        'query_executive_brief' => 'executive_brief.compose',
    ];

    public function __construct(private readonly AgentToolRegistry $registry) {}

    public function query(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tool' => ['required', 'string', Rule::in(array_keys(self::ALLOWED_TOOLS))],
            'params' => ['nullable', 'array'],
        ]);

        $registryKey = self::ALLOWED_TOOLS[$validated['tool']];

        try {
            $result = $this->registry->call($registryKey, $validated['params'] ?? [], $request->user());
        } catch (AuthorizationException $exception) {
            return response()->json(['error' => $exception->getMessage()], 403);
        }

        return response()->json([
            'data' => [
                'tool' => $validated['tool'],
                'result' => $this->registry->redact($result),
            ],
        ]);
    }
}
