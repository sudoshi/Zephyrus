<?php

namespace Tests\Unit\Support\Operations;

use App\Support\Operations\SourceFreshness;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class SourceFreshnessTest extends TestCase
{
    private const NOW = '2026-12-23T12:00:00Z';

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(CarbonImmutable::parse(self::NOW));
    }

    #[DataProvider('observations')]
    public function test_status_follows_the_source_clock(?string $observedAt, string $status, ?int $age): void
    {
        $source = $this->make($observedAt);

        $this->assertSame($status, $source['status']);
        $this->assertSame($age, $source['age_minutes']);
    }

    /** @return iterable<string, array{?string, string, ?int}> */
    public static function observations(): iterable
    {
        yield 'never observed' => [null, 'missing', null];
        yield 'within cadence' => ['2026-12-23T11:50:00Z', 'fresh', 10];
        yield 'past cadence' => ['2026-12-23T11:30:00Z', 'aging', 30];
        yield 'past limit' => ['2026-12-23T10:00:00Z', 'stale', 120];
        yield 'ordinary drift' => ['2026-12-23T12:04:00Z', 'fresh', 0];
        // A future observation cannot vouch for the present. Clamping it to
        // zero minutes old used to report a skewed feed as current.
        yield 'clock skew' => ['2026-12-23T14:00:00Z', 'degraded', null];
    }

    public function test_clock_skew_says_why_the_age_is_withheld(): void
    {
        $source = $this->make('2026-12-23T14:00:00Z');

        $this->assertStringContainsString('ahead of the server clock', $source['message']);
        $this->assertNotNull($source['last_observed_at']);
    }

    public function test_a_partial_feed_is_degraded_even_when_recent(): void
    {
        $this->assertSame('degraded', $this->make('2026-12-23T11:59:00Z', degraded: true)['status']);
    }

    public function test_a_missing_feed_stays_missing_when_also_flagged_partial(): void
    {
        $this->assertSame('missing', $this->make(null, degraded: true)['status']);
    }

    /** @return array<string, mixed> */
    private function make(?string $observedAt, bool $degraded = false): array
    {
        return SourceFreshness::make(
            key: 'test.feed',
            label: 'Test feed',
            lastObservedAt: $observedAt === null ? null : CarbonImmutable::parse($observedAt),
            expectedCadenceMinutes: 15,
            staleAfterMinutes: 60,
            degraded: $degraded,
        );
    }
}
