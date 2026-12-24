<?php

namespace App\Http\Controllers\Api\Eddy;

use App\Exceptions\EddyProposalConflictException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Eddy\EddyProposeActionRequest;
use App\Models\User;
use App\Services\Eddy\EddyActionService;
use App\Services\Eddy\EddyLearningService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use Laravel\Sanctum\TransientToken;

class EddyActionController extends Controller
{
    public function __construct(
        private readonly EddyActionService $actions,
        private readonly EddyLearningService $learning,
    ) {}

    /**
     * Propose a governance action. Reachable by a web-session human (the dock) or
     * by Eddy's scoped token (the agent callback). Requires the ops:draft ability —
     * session users hold it implicitly; a scoped token must carry it. Auto-approve
     * is honoured only when the caller can() ops:approve (humans), never for Eddy.
     */
    public function propose(EddyProposeActionRequest $request): JsonResponse
    {
        $user = $request->user();
        $human = $this->actsAsHuman($user);

        // A real scoped token must carry ops:draft. A web-session/SPA human always may.
        if (! $human && ! $user->tokenCan('ops:draft')) {
            return response()->json(['error' => 'Caller lacks the ops:draft ability.'], 403);
        }

        // Only a web-session/stateful human may approve. A bearer-token caller is
        // draft-only even if a misissued token ever carries ops:approve.
        $canApprove = $human;
        $approve = $request->boolean('approve') && $canApprove;

        try {
            $result = $this->actions->propose($user, $request->validated(), $approve);
        } catch (AuthorizationException $exception) {
            return response()->json(['error' => $exception->getMessage()], 403);
        } catch (InvalidArgumentException $exception) {
            return response()->json(['error' => $exception->getMessage()], 422);
        }

        return response()->json(['data' => $result], 201);
    }

    /** Session (web) or SPA-stateful auth = a human; a real personal access token = the agent. */
    private function actsAsHuman(User $user): bool
    {
        $token = $user->currentAccessToken();

        return $token === null || $token instanceof TransientToken;
    }

    /**
     * Mint a short-TTL, ability-scoped token for the Eddy agent loop. NEVER carries
     * ops:approve — Eddy can draft but a human must approve. (First use of HasApiTokens.)
     */
    public function mintAgentToken(Request $request): JsonResponse
    {
        $abilities = (array) config('eddy.abilities.write', ['ops:read', 'ops:draft']);
        $expiresAt = now()->addMinutes(15);
        $token = $request->user()->createToken('eddy-agent', $abilities, $expiresAt);

        return response()->json([
            'data' => [
                'token' => $token->plainTextToken,
                'abilities' => $abilities,
                'expires_at' => $expiresAt->toIso8601String(),
            ],
        ]);
    }

    /** The proposable-action catalog (tiers + risk) for the dock + the agent. */
    public function catalog(): JsonResponse
    {
        return response()->json(['data' => $this->actions->catalog()]);
    }

    /**
     * Record a human dismissal of an Eddy proposal so preference learning weights
     * both approvals and rejections. Never creates or mutates domain records.
     */
    public function dismiss(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'action_type' => ['required', 'string', 'max:80'],
        ]);

        $actionType = (string) $validated['action_type'];
        if (! $this->actions->isProposable($actionType)) {
            return response()->json(['error' => "Action type [{$actionType}] is not proposable by Eddy."], 422);
        }

        $this->learning->recordDecision($request->user(), $actionType, 'rejected');

        return response()->json([
            'data' => [
                'action_type' => $actionType,
                'recorded' => true,
            ],
        ]);
    }

    /**
     * Edit a pending Eddy draft proposal at its exact expected version (human web session only).
     */
    public function editDraft(Request $request, string $approvalUuid): JsonResponse
    {
        $user = $request->user();
        if (! $this->actsAsHuman($user)) {
            return response()->json(['error' => 'Only a human operator may edit a pending proposal.'], 403);
        }

        $validated = $request->validate([
            'version' => ['required', 'integer', 'min:1'],
            'title' => ['nullable', 'string', 'max:300'],
            'scope_key' => ['nullable', 'string', 'max:160'],
            'rationale' => ['nullable', 'string', 'max:2000'],
            'runner_up' => ['nullable', 'string', 'max:1000'],
            'params' => ['nullable', 'array'],
        ]);

        try {
            $result = $this->actions->editDraft($user, $approvalUuid, (int) $validated['version'], $validated);
        } catch (AuthorizationException $exception) {
            return response()->json(['error' => $exception->getMessage()], 403);
        } catch (EddyProposalConflictException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
                'current_version' => $exception->currentVersion,
                'current_status' => $exception->currentStatus,
            ], 409);
        }

        return response()->json(['data' => $result]);
    }

    /**
     * Atomically approve a pending Eddy draft proposal at its exact expected version (human only).
     */
    public function approveDraft(Request $request, string $approvalUuid): JsonResponse
    {
        $user = $request->user();
        if (! $this->actsAsHuman($user)) {
            return response()->json(['error' => 'Approval is human-only; agent tokens cannot approve.'], 403);
        }

        $validated = $request->validate([
            'version' => ['required', 'integer', 'min:1'],
        ]);

        try {
            $result = $this->actions->approveDraft($user, $approvalUuid, (int) $validated['version']);
        } catch (AuthorizationException $exception) {
            return response()->json(['error' => $exception->getMessage()], 403);
        } catch (EddyProposalConflictException $exception) {
            return response()->json([
                'error' => $exception->getMessage(),
                'code' => $exception->errorCode,
                'current_version' => $exception->currentVersion,
                'current_status' => $exception->currentStatus,
            ], 409);
        }

        return response()->json(['data' => $result]);
    }
}
