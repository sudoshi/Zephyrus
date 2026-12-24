<?php

namespace Tests\Feature\Eddy;

use App\Models\Eddy\EddyCloudUsage;
use App\Models\User;
use App\Services\Eddy\EddyChatService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EddyOfflineFallbackTest extends TestCase
{
    use RefreshDatabase;

    public function test_offline_fallback_builds_live_shift_brief_and_persists_without_cloud_usage(): void
    {
        $user = User::factory()->create();
        $chat = app(EddyChatService::class);

        $prep = $chat->prepareStream($user, [
            'message' => '/brief',
            'surface' => 'command_center',
            'page_data' => ['dataSource' => 'simulated'],
        ]);

        $fallback = $chat->offlineFallbackForStream($user, $prep);

        $this->assertSame('offline', $fallback['provider']);
        $this->assertSame('eddy_unavailable', $fallback['fallback_reason']);
        $this->assertStringContainsString('Live Operational Brief', $fallback['clean_reply']);
        $this->assertStringContainsString('simulated/demo', $fallback['clean_reply']);
        $this->assertNotEmpty($fallback['sources']);
        $this->assertNotEmpty($fallback['follow_ups']);

        $assistant = $chat->persistStreamResult($user, $prep, $fallback);
        $this->assertSame('offline', $assistant->metadata['provider']);
        $this->assertSame($fallback['sources'], $assistant->metadata['sources']);
        $this->assertSame(0, EddyCloudUsage::count());
    }

    public function test_offline_fallback_generates_copyable_draft_cards_and_freshness_reports(): void
    {
        $user = User::factory()->create();
        $chat = app(EddyChatService::class);

        $draftPrep = $chat->prepareStream($user, ['message' => '/draft huddle brief', 'surface' => 'rtdc']);
        $draftResp = $chat->offlineFallbackForStream($user, $draftPrep);

        $this->assertCount(1, $draftResp['drafts']);
        $this->assertSame('huddle_brief', $draftResp['drafts'][0]['kind']);
        $this->assertStringContainsString('HUDDLE BRIEF', $draftResp['drafts'][0]['body']);

        $freshPrep = $chat->prepareStream($user, ['message' => '/freshness', 'surface' => 'ed']);
        $freshResp = $chat->offlineFallbackForStream($user, $freshPrep);

        $this->assertStringContainsString('Feed Freshness & Integration Health', $freshResp['clean_reply']);
    }
}
