<?php

namespace Tests\Feature\Eddy;

use App\Models\User;
use App\Services\Eddy\EddyProviderPolicyService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class EddyVoiceAndGeminiTest extends TestCase
{
    use RefreshDatabase;

    public function test_tts_and_transcribe_work_in_demo_mode_without_baa_enforcement(): void
    {
        config(['eddy.baa.enforce' => false, 'eddy.baa.gemini_signed' => false]);
        Http::fake([
            '*/eddy/tts' => Http::response('RIFF....WAVEfmt ', 200, ['Content-Type' => 'audio/wav']),
            '*/eddy/transcribe' => Http::response(['text' => 'Summarize ED boarding.'], 200),
        ]);

        $user = User::factory()->create();

        $tts = $this->actingAs($user)
            ->post('/api/eddy/tts', ['text' => 'House capacity is steady.', 'voice' => 'Charon']);
        $tts->assertOk();
        $this->assertStringContainsString('audio/wav', (string) $tts->headers->get('Content-Type'));

        $this->actingAs($user)
            ->postJson('/api/eddy/transcribe', [
                'audio_base64' => base64_encode('mock-audio-stream-payload'),
                'mime_type' => 'audio/webm',
            ])
            ->assertOk()
            ->assertJsonPath('data.text', 'Summarize ED boarding.');
    }

    public function test_tts_enforces_baa_when_strict_enforcement_is_enabled(): void
    {
        config(['eddy.baa.enforce' => true, 'eddy.baa.gemini_signed' => false]);
        $user = User::factory()->create();

        $this->actingAs($user)
            ->postJson('/api/eddy/tts', ['text' => 'Hello'])
            ->assertStatus(412)
            ->assertJsonPath('code', 'BAA_REQUIRED');
    }

    public function test_gemini_transport_is_valid_and_deep_mode_forwards_in_chat_envelope(): void
    {
        $policy = app(EddyProviderPolicyService::class);
        $errors = $policy->validateProfileAttributes([
            'provider_type' => 'gemini',
            'transport' => 'gemini_generate_content',
            'entitlement_type' => 'org_api_key',
            'capabilities' => ['chat', 'streaming', 'tool_calling'],
        ]);
        $this->assertSame([], $errors);

        Http::fake(['*/eddy/chat' => Http::response([
            'reply' => 'Deep brief.', 'provider' => 'gemini', 'model' => 'gemini-2.5-pro', 'status' => 'success',
        ], 200)]);

        $user = User::factory()->create();
        $this->actingAs($user)
            ->postJson('/api/eddy/chat', ['message' => 'deep dive', 'surface' => 'command_center', 'mode' => 'deep'])
            ->assertOk();

        Http::assertSent(fn ($request): bool => ($request->data()['mode'] ?? null) === 'deep');
    }
}
