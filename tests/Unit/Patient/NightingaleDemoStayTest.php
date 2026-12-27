<?php

namespace Tests\Unit\Patient;

use App\Nightingale\Demo\DemoStay;
use App\Nightingale\Demo\NightingaleDemoCohort;
use Illuminate\Support\Str;
use Tests\TestCase;

final class NightingaleDemoStayTest extends TestCase
{
    private const KINDS = ['today', 'pathway', 'pathway_events', 'discharge_readiness', 'rounds_summary', 'care_team'];

    public function test_second_edition_content_is_byte_stable_for_all_six_views(): void
    {
        // Captured from the original DemoStay at 66ce5fa5, before edition 3 existed.
        // New copy belongs in a new edition, never in these released payloads.
        $released = [
            'demo1' => '95ea70e8908d8735b2cf03dee0dee047b412b6d63dd4b503bb260865de3e8e16',
            'demo2' => 'eb0380ef27827e27458061b569f1b1db7279d4f55b723121ef0a2b534430e4ec',
            'demo3' => 'f32c9f98f57e1d90556262cfbce39267dec836f542e5e1c309613b778718b020',
            'demo4' => 'f952b7d9f9f440dd318fd1aac67bc30c7c476c96463771881586ca6bc5f85ea8',
            'demo5' => '6d427da6847cc2a514eed371a37f596ab194c60fe58ae5fba2d5c6b3c448979b',
        ];
        foreach ($released as $alias => $digest) {
            $stay = new DemoStay($alias);
            $views = [];
            foreach (self::KINDS as $kind) {
                $views[$kind] = $stay->content($kind, 2);
            }
            $this->assertSame($digest, hash('sha256', json_encode($views, JSON_THROW_ON_ERROR)), $alias);
        }
    }

    public function test_third_edition_briefs_are_short_and_link_only_to_the_patients_own_team(): void
    {
        $ids = [];
        foreach (NightingaleDemoCohort::loginAliases() as $alias) {
            $stay = new DemoStay($alias);
            $today = $stay->content('today', 3);
            $team = array_column($stay->content('care_team', 3)['members'], 'role', 'display_name');
            $this->assertCount(3, $today['concerns']);
            foreach ($today['concerns'] as $concern) {
                $this->assertSame($team[$concern['helper_name']], $concern['helper_role']);
                $this->assertStringEndsWith('?', $concern['question']);
                $this->assertStringEndsWith('?', $concern['backup_question']);
                $this->assertNotSame($concern['question'], $concern['backup_question']);
            }

            foreach ([...$today['concerns'], ...$today['trends']] as $item) {
                $this->assertTrue(Str::isUuid($item['item_uuid']));
                $this->assertArrayNotHasKey($item['item_uuid'], $ids);
                $ids[$item['item_uuid']] = true;
                foreach ($item as $field => $text) {
                    $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
                    $this->assertNotEmpty($words, "$alias $field");
                    $this->assertLessThanOrEqual($field === 'label' ? 8 : 30, count($words), "$alias $field");
                }
            }

            foreach (array_diff(self::KINDS, ['today']) as $kind) {
                $view = $stay->content($kind, 3);
                $this->assertArrayNotHasKey('concerns', $view);
                $this->assertArrayNotHasKey('trends', $view);
            }
        }
    }

    public function test_trends_keep_the_measurements_and_units_from_the_original_stays(): void
    {
        // Values in the released summaries. The oxygen pair is at rest, not during a walk.
        $measurements = [
            'demo1' => [['81.6 kg', '79.8 kg']],
            'demo2' => [['38.8 °C', '37.1 °C'], ['93%', '96%']],
            'demo3' => [['15 feet', '65 feet']],
            'demo4' => [['7 out of 10', '3 out of 10']],
            'demo5' => [['4 out of 10', '2 out of 10']],
        ];
        foreach ($measurements as $alias => $pairs) {
            $trends = (new DemoStay($alias))->content('today', 3)['trends'];
            $this->assertSame($pairs, array_map(fn ($row) => [$row['from_value'], $row['to_value']], $trends), $alias);
            foreach ($trends as $trend) {
                $this->assertNotSame($trend['from_when'], $trend['to_when']);
            }
        }
    }
}
