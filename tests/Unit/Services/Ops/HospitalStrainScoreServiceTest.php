<?php

namespace Tests\Unit\Services\Ops;

use App\Services\Ops\HospitalStrainScoreService;
use PHPUnit\Framework\TestCase;

class HospitalStrainScoreServiceTest extends TestCase
{
    public function test_strain_score_is_bounded_and_consistent_across_inputs(): void
    {
        $svc = new HospitalStrainScoreService;

        $this->assertSame(0, $svc->score(['net_beds' => 10, 'ed_boarders' => 0]));
        $this->assertSame('success', $svc->statusFor(15));
        $this->assertSame('warning', $svc->statusFor(45));
        $this->assertSame('critical', $svc->statusFor(75));

        $score = $svc->score([
            'current_net_beds' => -5,
            'ed_boarders' => 8,
            'transport_at_risk' => 4,
            'blocked_beds' => 4,
        ]);
        $this->assertSame(80, $score);
        $this->assertSame('critical', $svc->statusFor($score));
        $this->assertSame(100, $svc->score(['net_beds' => -50, 'ed_boarders' => 50]));
    }

    public function test_evidence_confidence_scales_monotonically_with_sample_and_sources(): void
    {
        $svc = new HospitalStrainScoreService;

        $low = $svc->evidenceConfidence(1, 1);
        $mid = $svc->evidenceConfidence(6, 2);
        $high = $svc->evidenceConfidence(20, 4);

        $this->assertGreaterThanOrEqual(0.55, $low);
        $this->assertLessThan($mid, $low);
        $this->assertLessThan($high, $mid);
        $this->assertLessThanOrEqual(0.95, $high);
    }
}
