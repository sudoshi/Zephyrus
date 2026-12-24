<?php

namespace App\Services\Eddy;

use App\Models\Eddy\EddyCloudUsage;
use App\Models\Eddy\EddyConversation;
use App\Models\Eddy\EddyMessage;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Subsystem A proxy — builds the chat envelope, resolves the surface's provider
 * policy, calls the stateless Eddy service, and OWNS all persistence:
 * conversation + messages + the cloud-usage ledger. Eddy holds no DB creds.
 */
class EddyChatService
{
    public function __construct(
        private readonly EddyProviderPolicyService $policy,
        private readonly EddyContextService $context,
        private readonly EddyKnowledgeService $knowledge,
        private readonly EddyLearningService $learning,
        private readonly EddyOfflineFallbackService $offlineFallback,
    ) {}

    /**
     * @param  array{message:string, surface?:?string, page_context?:?string, page_component?:?string, page_data?:?array, conversation_id?:?string}  $input
     * @return array<string, mixed>
     */
    public function chat(User $user, array $input): array
    {
        $surface = $this->normalizeSurface($input['surface'] ?? 'chat');
        $message = (string) $input['message'];

        $conversation = $this->resolveConversation($user, $input['conversation_id'] ?? null, $surface, $message, $input['origin'] ?? 'web');
        $providerPolicy = $this->policy->payloadForSurface($surface) ?? $this->localFallbackPolicy();

        // History = prior turns only (the user's new message is sent separately).
        $history = $this->history($conversation);

        EddyMessage::create([
            'eddy_conversation_id' => $conversation->eddy_conversation_id,
            'role' => 'user',
            'content' => $message,
            'metadata' => ['surface' => $surface],
        ]);

        $result = $this->callEddy($user, $message, $surface, $input, $history, $conversation, $providerPolicy);

        if ($result === null) {
            return [
                'conversation_id' => $conversation->eddy_conversation_uuid,
                'status' => 'error',
                'message' => 'Eddy is unavailable right now. Please try again shortly.',
            ];
        }

        $drafts = $this->sanitizeDrafts($result['drafts'] ?? []);
        $followUps = $this->sanitizeFollowUps($result['follow_ups'] ?? []);
        $sources = is_array($result['sources'] ?? null) ? $result['sources'] : [];

        $assistant = EddyMessage::create([
            'eddy_conversation_id' => $conversation->eddy_conversation_id,
            'role' => 'assistant',
            'content' => (string) ($result['reply'] ?? ''),
            'metadata' => [
                'provider' => $result['provider'] ?? null,
                'model' => $result['model'] ?? null,
                'route_reason' => $result['route_reason'] ?? null,
                'fallback_reason' => $result['fallback_reason'] ?? null,
                'tokens_in' => $result['tokens_in'] ?? 0,
                'tokens_out' => $result['tokens_out'] ?? 0,
                'cost_usd' => $result['cost_usd'] ?? 0,
                'redaction_count' => $result['sanitizer_redaction_count'] ?? 0,
                'status' => $result['status'] ?? 'success',
                'proposed_action' => $result['proposed_action'] ?? null,
                'drafts' => $drafts,
                'follow_ups' => $followUps,
                'sources' => $sources,
            ],
        ]);

        $this->recordCloudUsageIfApplicable($user, $surface, $providerPolicy, $result);

        // Surface a proposed action (a DRAFT for human approval — Eddy never executes).
        // Only pass through allowlisted action types; the propose endpoint re-validates.
        $proposedAction = $this->sanitizeProposedAction($result['proposed_action'] ?? null);

        return [
            'conversation_id' => $conversation->eddy_conversation_uuid,
            'status' => $result['status'] ?? 'success',
            'message' => [
                'id' => $assistant->eddy_message_id,
                'role' => 'assistant',
                'content' => $assistant->content,
                'provider' => $result['provider'] ?? null,
                'model' => $result['model'] ?? null,
                'route_reason' => $result['route_reason'] ?? null,
                'fallback_reason' => $result['fallback_reason'] ?? null,
                'proposed_action' => $proposedAction,
                'drafts' => $drafts,
                'follow_ups' => $followUps,
                'sources' => $sources,
            ],
        ];
    }

    private function resolveConversation(User $user, ?string $conversationId, string $surface, string $message, string $origin = 'web'): EddyConversation
    {
        if ($conversationId) {
            $existing = EddyConversation::forUser($user->id)
                ->where('eddy_conversation_uuid', $conversationId)
                ->first();
            if ($existing) {
                return $existing;
            }
        }

        return EddyConversation::create([
            'eddy_conversation_uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'surface' => $surface,
            'title' => Str::limit($message, 60),
            'origin' => in_array($origin, ['web', 'hummingbird'], true) ? $origin : 'web',
        ]);
    }

    /**
     * @return array<int, array{role:string, content:string}>
     */
    private function history(EddyConversation $conversation): array
    {
        return $conversation->messages()
            ->whereIn('role', ['user', 'assistant'])
            ->orderByDesc('eddy_message_id')
            ->limit(10)
            ->get(['role', 'content'])
            ->reverse()
            ->map(fn (EddyMessage $m): array => ['role' => $m->role, 'content' => $m->content])
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<int, array{role:string, content:string}>  $history
     * @param  array<string, mixed>  $providerPolicy
     * @return array<string, mixed>|null
     */
    private function callEddy(User $user, string $message, string $surface, array $input, array $history, EddyConversation $conversation, array $providerPolicy): ?array
    {
        try {
            $request = Http::timeout((int) config('services.eddy.timeout', 30))
                ->acceptJson();
            $sharedSecret = trim((string) config('services.eddy.shared_secret', ''));
            if ($sharedSecret !== '') {
                $request = $request->withHeaders(['X-Internal-Service-Token' => $sharedSecret]);
            }
            $response = $request->post(
                rtrim((string) config('services.eddy.url'), '/').'/eddy/chat',
                $this->buildEnvelope($user, $message, $surface, $input, $history, $conversation, $providerPolicy),
            );
        } catch (\Throwable $e) {
            Log::warning('eddy.chat.transport_failed', ['error' => $e->getMessage()]);

            return null;
        }

        if ($response->failed()) {
            Log::warning('eddy.chat.http_error', ['status' => $response->status()]);

            return null;
        }

        return $response->json();
    }

    /**
     * @param  array<string, mixed>  $providerPolicy
     * @param  array<string, mixed>  $result
     */
    private function recordCloudUsageIfApplicable(User $user, string $surface, array $providerPolicy, array $result): void
    {
        $provider = (string) ($result['provider'] ?? 'ollama');
        // A cloud call actually happened only when a non-local provider answered.
        if ($provider === 'ollama' || $provider === '') {
            return;
        }

        EddyCloudUsage::create([
            'user_id' => $user->id,
            'tokens_in' => (int) ($result['tokens_in'] ?? 0),
            'tokens_out' => (int) ($result['tokens_out'] ?? 0),
            'cost_usd' => (float) ($result['cost_usd'] ?? 0),
            'model' => (string) ($result['model'] ?? ''),
            'request_hash' => $result['request_hash'] ?? null,
            'sanitizer_redaction_count' => (int) ($result['sanitizer_redaction_count'] ?? 0),
            'route_reason' => $result['route_reason'] ?? null,
            'provider' => $provider,
            'transport' => $result['transport'] ?? null,
            'provider_profile_id' => $providerPolicy['profile_id'] ?? null,
            'entitlement_type' => $providerPolicy['entitlement'] ?? 'org_api_key',
            'request_surface' => $surface,
            'status' => (string) ($result['status'] ?? 'success'),
            'fallback_reason' => $result['fallback_reason'] ?? null,
            'response_latency_ms' => $result['latency_ms'] ?? null,
        ]);
    }

    private function normalizeSurface(?string $surface): string
    {
        $surface = $surface ?: 'chat';

        return in_array($surface, EddyProviderPolicyService::SURFACES, true) ? $surface : 'chat';
    }

    /**
     * @return array<string, mixed>
     */
    private function localFallbackPolicy(): array
    {
        return [
            'provider_type' => 'ollama',
            'profile_id' => 'local-medgemma',
            'mode' => 'local_only',
            'model' => (string) config('eddy.models.chat_local'),
            'entitlement' => 'local',
            'settings' => [],
        ];
    }

    /**
     * The full chat envelope sent to Eddy (shared by the request/response and the
     * streaming paths).
     *
     * @param  array<string, mixed>  $input
     * @param  array<int, array{role:string, content:string}>  $history
     * @param  array<string, mixed>  $providerPolicy
     * @return array<string, mixed>
     */
    private function buildEnvelope(User $user, string $message, string $surface, array $input, array $history, EddyConversation $conversation, array $providerPolicy): array
    {
        $liveContext = $this->context->forSurface($user, $surface);
        $standingRules = array_values(array_filter(
            array_map(static fn (mixed $r): string => trim((string) $r), (array) ($input['standing_rules'] ?? [])),
            static fn (string $r): bool => $r !== '',
        ));

        return [
            'message' => $message,
            'surface' => $surface,
            'page_context' => $input['page_context'] ?? null,
            'page_component' => $input['page_component'] ?? null,
            'page_data' => (object) ($input['page_data'] ?? []),
            'history' => $history,
            'user_profile' => [
                'name' => $user->name,
                'roles' => $user->getRoleNames()->all(),
                'preferences' => $this->learning->preferencesFor($user),   // Phase 6 learned ordering
                'standing_rules' => array_slice($standingRules, 0, 8),
            ],
            'user_id' => $user->id,
            'conversation_id' => $conversation->eddy_conversation_uuid,
            'provider_policy' => $providerPolicy,
            'live_context' => $liveContext ?: (object) [],
            'knowledge' => $this->knowledge->forSurface($surface, $message),
            'allowed_actions' => array_keys(EddyActionService::CATALOG),
            'mode' => ($input['mode'] ?? 'fast') === 'deep' ? 'deep' : 'fast',
        ];
    }

    /**
     * Prepare a streaming turn: resolve/create the conversation, persist the user
     * message, and build the envelope. The controller proxies Eddy's SSE; the
     * assistant turn is persisted on completion via persistStreamResult().
     *
     * @param  array<string, mixed>  $input
     * @return array{conversation:EddyConversation, surface:string, providerPolicy:array<string,mixed>, envelope:array<string,mixed>}
     */
    public function prepareStream(User $user, array $input): array
    {
        $surface = $this->normalizeSurface($input['surface'] ?? 'chat');
        $message = (string) $input['message'];
        $conversation = $this->resolveConversation($user, $input['conversation_id'] ?? null, $surface, $message, $input['origin'] ?? 'web');
        $providerPolicy = $this->policy->payloadForSurface($surface) ?? $this->localFallbackPolicy();
        $history = $this->history($conversation);

        EddyMessage::create([
            'eddy_conversation_id' => $conversation->eddy_conversation_id,
            'role' => 'user',
            'content' => $message,
            'metadata' => ['surface' => $surface],
        ]);

        return [
            'conversation' => $conversation,
            'surface' => $surface,
            'providerPolicy' => $providerPolicy,
            'envelope' => $this->buildEnvelope($user, $message, $surface, $input, $history, $conversation, $providerPolicy),
        ];
    }

    /**
     * Persist the streamed assistant turn from Eddy's terminal `complete` frame.
     *
     * @param  array{conversation:EddyConversation, surface:string, providerPolicy:array<string,mixed>}  $prep
     * @param  array<string, mixed>  $complete
     */
    public function persistStreamResult(User $user, array $prep, array $complete): EddyMessage
    {
        $conversation = $prep['conversation'];
        $proposed = $this->sanitizeProposedAction($complete['proposed_action'] ?? null);
        $drafts = $this->sanitizeDrafts($complete['drafts'] ?? []);
        $followUps = $this->sanitizeFollowUps($complete['follow_ups'] ?? []);
        $liveSources = is_array($prep['envelope']['live_context'] ?? null)
            ? ($prep['envelope']['live_context']['sources'] ?? [])
            : [];
        $sources = is_array($complete['sources'] ?? null) ? $complete['sources'] : (is_array($liveSources) ? $liveSources : []);

        $assistant = EddyMessage::create([
            'eddy_conversation_id' => $conversation->eddy_conversation_id,
            'role' => 'assistant',
            'content' => (string) ($complete['clean_reply'] ?? ''),
            'metadata' => [
                'provider' => $complete['provider'] ?? null,
                'model' => $complete['model'] ?? null,
                'transport' => $complete['transport'] ?? null,
                'route_reason' => $complete['route_reason'] ?? null,
                'fallback_reason' => $complete['fallback_reason'] ?? null,
                'tokens_in' => (int) ($complete['tokens_in'] ?? 0),
                'tokens_out' => (int) ($complete['tokens_out'] ?? 0),
                'cost_usd' => (float) ($complete['cost_usd'] ?? 0),
                'redaction_count' => (int) ($complete['sanitizer_redaction_count'] ?? 0),
                'status' => 'success',
                'streamed' => true,
                'proposed_action' => $proposed,
                'drafts' => $drafts,
                'follow_ups' => $followUps,
                'sources' => $sources,
            ],
        ]);

        // Record full cloud usage + redaction accounting when a cloud provider answered.
        $provider = (string) ($complete['provider'] ?? 'ollama');
        if (! in_array($provider, ['ollama', 'offline', ''], true)) {
            $this->recordCloudUsageIfApplicable($user, $prep['surface'], $prep['providerPolicy'], [
                'provider' => $provider,
                'model' => (string) ($complete['model'] ?? ''),
                'transport' => $complete['transport'] ?? null,
                'tokens_in' => (int) ($complete['tokens_in'] ?? 0),
                'tokens_out' => (int) ($complete['tokens_out'] ?? 0),
                'cost_usd' => (float) ($complete['cost_usd'] ?? 0),
                'latency_ms' => $complete['latency_ms'] ?? null,
                'request_hash' => $complete['request_hash'] ?? null,
                'route_reason' => $complete['route_reason'] ?? null,
                'fallback_reason' => $complete['fallback_reason'] ?? null,
                'sanitizer_redaction_count' => (int) ($complete['sanitizer_redaction_count'] ?? 0),
                'status' => 'success',
                'request_surface' => $prep['surface'],
            ]);
        }

        return $assistant;
    }

    /**
     * Build a deterministic live-telemetry fallback response when the Eddy model
     * service is unavailable during streaming.
     *
     * @param  array{conversation:EddyConversation, surface:string, providerPolicy:array<string,mixed>, envelope:array<string,mixed>}  $prep
     * @return array<string, mixed>
     */
    public function offlineFallbackForStream(User $user, array $prep, string $fallbackReason = 'eddy_unavailable'): array
    {
        $live = is_array($prep['envelope']['live_context'] ?? null) ? $prep['envelope']['live_context'] : [];
        $pageData = is_array($prep['envelope']['page_data'] ?? null)
            ? $prep['envelope']['page_data']
            : (array) ($prep['envelope']['page_data'] ?? []);

        return $this->offlineFallback->respond(
            $user,
            $prep['surface'],
            (string) ($prep['envelope']['message'] ?? ''),
            $live,
            $pageData,
            $fallbackReason,
        );
    }

    /**
     * Report active surface routing, PHI/BAA posture, and capabilities for the UI.
     * Secret-safe: exposes no API keys or message content.
     *
     * @return array<string, mixed>
     */
    public function statusFor(User $user, ?string $surface = 'chat'): array
    {
        $normalizedSurface = $this->normalizeSurface($surface);
        $providerPolicy = $this->policy->payloadForSurface($normalizedSurface) ?? $this->localFallbackPolicy();
        $provider = (string) ($providerPolicy['provider_type'] ?? 'ollama');
        $allowCloud = (bool) config('eddy.allow_cloud', false);
        $effectiveProvider = ($provider !== 'ollama' && ! $allowCloud) ? 'ollama' : $provider;

        $enforceBaa = (bool) config('eddy.baa.enforce', false);
        $baaSigned = match ($effectiveProvider) {
            'ollama', '' => true,
            'anthropic' => (bool) config('eddy.baa.anthropic_signed', false),
            'gemini' => (bool) config('eddy.baa.gemini_signed', false),
            default => false,
        };

        $resolvedModel = match ($effectiveProvider) {
            'ollama' => (string) config('eddy.models.chat_local'),
            'gemini' => (string) ($providerPolicy['model'] ?? config('eddy.models.gemini_fast')),
            default => (string) ($providerPolicy['model'] ?? config('eddy.models.chat_cloud')),
        };

        return [
            'enabled' => (bool) config('services.eddy.enabled', false),
            'surface' => $normalizedSurface,
            'provider' => $effectiveProvider,
            'model' => $resolvedModel,
            'mode' => (string) ($providerPolicy['mode'] ?? config('eddy.default_provider_mode', 'local_first')),
            'allow_cloud' => $allowCloud,
            'phi_mode' => (! $enforceBaa || $baaSigned) ? 'full' : 'deidentified',
            'baa' => [
                'enforce' => $enforceBaa,
                'anthropic_signed' => (bool) config('eddy.baa.anthropic_signed', false),
                'gemini_signed' => (bool) config('eddy.baa.gemini_signed', false),
            ],
            'capabilities' => [
                'streaming' => true,
                'actions' => true,
                'learning' => (bool) config('eddy.learning.enabled', true),
                'embeddings' => (bool) config('eddy.embeddings.enabled', false),
                'deep_mode' => $allowCloud && $effectiveProvider !== 'ollama',
                'voice' => (bool) config('eddy.voice.enabled', true),
                'vision' => false,
            ],
            'voice' => [
                'enabled' => (bool) config('eddy.voice.enabled', true),
                'default_voice' => (string) config('eddy.voice.default_voice', 'Charon'),
                'voices' => config('eddy.voice.voices', []),
            ],
            'is_admin' => $user->hasRole(['super-admin', 'admin']),
        ];
    }

    /**
     * Validate a model-proposed action against the catalog and enrich it with
     * tier/risk for the dock. Unknown types are dropped (the propose endpoint
     * re-validates anyway). The model NEVER executes — this is a draft for a human.
     *
     * @param  array<string, mixed>|null  $proposed
     * @return array<string, mixed>|null
     */
    private function sanitizeProposedAction(?array $proposed): ?array
    {
        $type = is_array($proposed) ? (string) ($proposed['action_type'] ?? '') : '';
        $spec = EddyActionService::CATALOG[$type] ?? null;
        if ($spec === null) {
            return null;
        }

        return [
            'action_type' => $type,
            'title' => (string) ($proposed['title'] ?? $spec['label']),
            'params' => is_array($proposed['params'] ?? null) ? $proposed['params'] : [],
            'rationale' => isset($proposed['rationale']) ? (string) $proposed['rationale'] : null,
            'runner_up' => isset($proposed['runner_up']) ? (string) $proposed['runner_up'] : null,
            'tier' => $spec['tier'],
            'risk' => $spec['risk'],
            'label' => $spec['label'],
        ];
    }

    /**
     * @return array<int, array{kind:string, label:string, subject:string, body:string}>
     */
    private function sanitizeDrafts(mixed $raw): array
    {
        if (! is_array($raw)) {
            return [];
        }

        $allowed = [
            'shift_handoff' => 'Shift Handoff',
            'huddle_brief' => 'Huddle Brief',
            'escalation_memo' => 'Escalation Memo',
            'pdsa_charter' => 'PDSA Charter',
            'ops_status_report' => 'Ops Status Report',
        ];

        $out = [];
        foreach (array_slice($raw, 0, 3) as $item) {
            if (! is_array($item)) {
                continue;
            }
            $kind = (string) ($item['kind'] ?? 'shift_handoff');
            if (! array_key_exists($kind, $allowed)) {
                $kind = 'shift_handoff';
            }
            $body = trim((string) ($item['body'] ?? ''));
            if ($body === '') {
                continue;
            }
            $out[] = [
                'kind' => $kind,
                'label' => (string) ($item['label'] ?? $allowed[$kind]),
                'subject' => Str::limit(trim((string) ($item['subject'] ?? $allowed[$kind])), 120),
                'body' => Str::limit($body, 3200),
            ];
        }

        return $out;
    }

    /**
     * @return array<int, string>
     */
    private function sanitizeFollowUps(mixed $raw): array
    {
        if (! is_array($raw)) {
            return [];
        }

        return collect($raw)
            ->filter(static fn (mixed $v): bool => is_string($v) && trim($v) !== '')
            ->map(static fn (string $v): string => Str::limit(trim($v), 72, ''))
            ->unique()
            ->take(4)
            ->values()
            ->all();
    }
}
