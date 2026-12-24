<?php

namespace App\Http\Controllers\Api\Eddy;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Http;

/**
 * Proxies calm, clear neural voice synthesis (local Piper or Gemini HD TTS)
 * and audio transcription to the stateless Eddy service.
 *
 * BAA enforcement is configurable via `eddy.baa.enforce` (off in demo mode;
 * set EDDY_ENFORCE_BAA=true in production to require signed cloud BAAs).
 */
class EddyVoiceController extends Controller
{
    public function tts(Request $request): Response|JsonResponse
    {
        if (! (bool) config('eddy.voice.enabled', true)) {
            return response()->json(['error' => 'Eddy voice is disabled.'], 503);
        }

        if ((bool) config('eddy.baa.enforce', false) && ! (bool) config('eddy.baa.gemini_signed', false)) {
            return response()->json([
                'error' => 'Cloud neural TTS requires GEMINI_BAA_SIGNED=true when EDDY_ENFORCE_BAA=true.',
                'code' => 'BAA_REQUIRED',
            ], 412);
        }

        $validated = $request->validate([
            'text' => ['required', 'string', 'min:1', 'max:1200'],
            'voice' => ['nullable', 'string', 'max:40'],
        ]);

        $eddyUrl = rtrim((string) config('services.eddy.url'), '/').'/eddy/tts';

        try {
            $resp = Http::timeout(25)->post($eddyUrl, [
                'text' => $validated['text'],
                'voice' => $validated['voice'] ?? (string) config('eddy.voice.default_voice', 'Charon'),
            ]);
        } catch (\Throwable) {
            return response()->json(['error' => 'Eddy voice service is unavailable.'], 503);
        }

        if ($resp->failed()) {
            return response()->json(['error' => 'Voice synthesis unavailable.'], $resp->status() >= 400 ? $resp->status() : 502);
        }

        return response($resp->body(), 200, [
            'Content-Type' => $resp->header('Content-Type') ?: 'audio/wav',
            'Cache-Control' => 'no-store',
        ]);
    }

    public function transcribe(Request $request): JsonResponse
    {
        if (! (bool) config('eddy.voice.enabled', true)) {
            return response()->json(['error' => 'Eddy voice is disabled.'], 503);
        }

        if ((bool) config('eddy.baa.enforce', false) && ! (bool) config('eddy.baa.gemini_signed', false)) {
            return response()->json([
                'error' => 'Cloud audio transcription requires GEMINI_BAA_SIGNED=true when EDDY_ENFORCE_BAA=true.',
                'code' => 'BAA_REQUIRED',
            ], 412);
        }

        $validated = $request->validate([
            'audio_base64' => ['required', 'string', 'min:16', 'max:6500000'],
            'mime_type' => ['nullable', 'string', 'max:64'],
        ]);

        $eddyUrl = rtrim((string) config('services.eddy.url'), '/').'/eddy/transcribe';

        try {
            $resp = Http::timeout(25)->acceptJson()->post($eddyUrl, [
                'audio_base64' => $validated['audio_base64'],
                'mime_type' => $validated['mime_type'] ?? 'audio/webm',
            ]);
        } catch (\Throwable) {
            return response()->json(['error' => 'Eddy transcription service is unavailable.'], 503);
        }

        if ($resp->failed()) {
            return response()->json(['error' => 'Audio transcription unavailable.'], $resp->status() >= 400 ? $resp->status() : 502);
        }

        return response()->json(['data' => ['text' => (string) ($resp->json('text') ?? '')]]);
    }
}
