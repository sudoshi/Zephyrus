<?php

namespace App\Http\Concerns;

use App\Models\User;
use App\Services\Eddy\EddyChatService;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Proxies Eddy's SSE token stream to the caller and persists the assistant turn
 * from the terminal `complete` frame. Shared by the web dock controller and the
 * Hummingbird mobile BFF so both stream the byte-identical contract: an opening
 * `conversation_id` frame, Eddy's passthrough token frames, a terminal `persisted`
 * frame carrying the sanitized proposed action, then `[DONE]`.
 *
 * Eddy is stateless — {@see EddyChatService} owns conversation/message persistence.
 */
trait ProxiesEddyChatStream
{
    /**
     * @param  array<string, mixed>  $validated
     * @param  array<string, string>  $extraHeaders
     */
    protected function streamEddyChat(EddyChatService $chat, User $user, array $validated, array $extraHeaders = []): StreamedResponse
    {
        $prep = $chat->prepareStream($user, $validated);
        $eddyUrl = rtrim((string) config('services.eddy.url'), '/').'/eddy/chat/stream';

        return response()->stream(function () use ($chat, $prep, $eddyUrl, $user) {
            $this->sseFrame(['conversation_id' => $prep['conversation']->eddy_conversation_uuid]);

            $buffer = '';
            $complete = null;
            $emittedUpstream = false;
            try {
                $http = Http::withOptions(['stream' => true])->timeout(180)->acceptJson();
                $sharedSecret = trim((string) config('services.eddy.shared_secret', ''));
                if ($sharedSecret !== '') {
                    $http = $http->withHeaders(['X-Internal-Service-Token' => $sharedSecret]);
                }
                $response = $http->post($eddyUrl, $prep['envelope']);
                if ($response->failed()) {
                    throw new \RuntimeException('Eddy upstream HTTP '.$response->status());
                }
                $body = $response->toPsrResponse()->getBody();
                while (! $body->eof()) {
                    $chunk = $body->read(2048);
                    if ($chunk === '') {
                        continue;
                    }
                    $emittedUpstream = true;
                    echo $chunk;            // passthrough Eddy's SSE frames to the caller
                    $this->sseFlush();
                    $buffer .= $chunk;
                    $complete = $this->extractCompleteFrame($buffer) ?? $complete;
                }
            } catch (\Throwable $e) {
                if (! $emittedUpstream) {
                    // Deterministic Offline Ops Core fallback — operators still get live telemetry.
                    $complete = $chat->offlineFallbackForStream($user, $prep, 'eddy_unavailable');
                    $this->sseFrame(['token' => $complete['clean_reply']]);
                    $this->sseFrame([
                        'complete' => true,
                        'clean_reply' => $complete['clean_reply'],
                        'proposed_action' => null,
                        'provider' => $complete['provider'],
                        'model' => $complete['model'],
                        'route_reason' => $complete['route_reason'],
                        'fallback_reason' => $complete['fallback_reason'],
                        'drafts' => $complete['drafts'],
                        'follow_ups' => $complete['follow_ups'],
                        'sources' => $complete['sources'],
                    ]);
                } else {
                    $this->sseFrame(['error' => 'Eddy stream was interrupted.']);
                }
            }

            if ($complete !== null) {
                $assistant = $chat->persistStreamResult($user, $prep, $complete);
                // The sanitized (tier/risk/label-enriched) proposal + rich metadata —
                // clients render cards and source pills from THIS authoritative frame.
                $this->sseFrame([
                    'persisted' => true,
                    'message_id' => $assistant->eddy_message_id,
                    'proposed_action' => $assistant->metadata['proposed_action'] ?? null,
                    'drafts' => $assistant->metadata['drafts'] ?? [],
                    'follow_ups' => $assistant->metadata['follow_ups'] ?? [],
                    'sources' => $assistant->metadata['sources'] ?? [],
                ]);
            }
            $this->sseFrame('[DONE]');
        }, 200, array_merge([
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ], $extraHeaders));
    }

    private function sseFrame(array|string $payload): void
    {
        echo 'data: '.(is_string($payload) ? $payload : json_encode($payload))."\n\n";
        $this->sseFlush();
    }

    private function sseFlush(): void
    {
        if (ob_get_level() > 0) {
            @ob_flush();
        }
        flush();
    }

    /**
     * Find the terminal `complete` frame in the accumulated SSE buffer.
     *
     * @return array<string, mixed>|null
     */
    private function extractCompleteFrame(string $buffer): ?array
    {
        foreach (explode("\n\n", $buffer) as $frame) {
            $line = trim($frame);
            if (! str_starts_with($line, 'data: ')) {
                continue;
            }
            $decoded = json_decode(substr($line, 6), true);
            if (is_array($decoded) && ($decoded['complete'] ?? false) === true) {
                return $decoded;
            }
        }

        return null;
    }
}
