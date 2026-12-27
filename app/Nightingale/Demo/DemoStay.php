<?php

namespace App\Nightingale\Demo;

use Ramsey\Uuid\Uuid;
use RuntimeException;

/**
 * Append-only editions of the five fictional stays. No live clinical inputs.
 * Edition 2 is already released, so its files and output must never change.
 */
final class DemoStay
{
    public const LATEST_EDITION = 3;

    private readonly array $story;

    /** Edition 3 additions: Today concerns and trends, and open criteria worded as open. */
    private ?array $additions = null;

    public function __construct(private readonly string $alias)
    {
        if (! isset(NightingaleDemoCohort::MEMBERS[$alias])) {
            throw new RuntimeException('nightingale_demo_unknown_story');
        }
        $this->story = json_decode(file_get_contents(resource_path("nightingale/demo/$alias.json")), true, flags: JSON_THROW_ON_ERROR);
        foreach (['stages' => 5, 'milestones' => 10, 'schedule' => 5, 'goals' => 2, 'education' => 3, 'events' => 4, 'criteria' => 4, 'needs' => 2, 'medicines' => 2, 'followup' => 2, 'warnings' => 3, 'rounds' => 3, 'next' => 3, 'questions' => 3, 'team' => 5] as $field => $size) {
            if (count($this->story[$field]) !== $size || ! array_is_list($this->story[$field])) {
                throw new RuntimeException('nightingale_demo_invalid_story');
            }
        }
        if (! in_array($this->story['current'], [2, 3, 4], true)) {
            throw new RuntimeException('nightingale_demo_invalid_stage');
        }
    }

    public function name(): string
    {
        return $this->story['name'];
    }

    private function rows(string $field, string $key, callable $convert): array
    {
        $out = [];
        foreach ($this->story[$field] as $i => $row) {
            $id = Uuid::uuid5(Uuid::NAMESPACE_URL, "https://zephyrus.acumenus.net/nightingale/demo-cohort/v2/$this->alias/$field/$i")->toString();
            $out[] = [$key => $id] + $convert($row, $i);
        }

        return $out;
    }

    public function content(string $kind, int $edition): array
    {
        return match ($edition) {
            2 => $this->baseContent($kind),
            3 => $this->thirdEdition($kind, $this->baseContent($kind)),
            default => throw new RuntimeException('nightingale_demo_unknown_edition'),
        };
    }

    /** Read only for edition 3, so a released edition 2 never depends on these files. */
    private function additions(): array
    {
        if ($this->additions !== null) {
            return $this->additions;
        }
        $additions = json_decode(file_get_contents(resource_path("nightingale/demo/v3/$this->alias.json")), true, flags: JSON_THROW_ON_ERROR);
        foreach (['still_to_check' => [2, 2], 'concerns' => [3, 3], 'trends' => [1, 2]] as $field => [$least, $most]) {
            $rows = $additions[$field] ?? null;
            if (! is_array($rows) || ! array_is_list($rows) || count($rows) < $least || count($rows) > $most) {
                throw new RuntimeException('nightingale_demo_invalid_story');
            }
        }
        $helpers = array_column($this->story['team'], 1, 0);
        foreach ($additions['concerns'] as $concern) {
            if (! isset($concern['helper_name'], $concern['helper_role'])
                || ($helpers[$concern['helper_name']] ?? null) !== $concern['helper_role']) {
                throw new RuntimeException('nightingale_demo_unknown_helper');
            }
        }

        return $this->additions = $additions;
    }

    private function thirdEdition(string $kind, array $content): array
    {
        if ($kind === 'discharge_readiness') {
            foreach ($this->additions()['still_to_check'] as $i => $label) {
                $content['criteria'][$i + 2]['label'] = $label;
            }
        }

        return $content + ($kind === 'today' ? $this->todayAdditions() : []);
    }

    private function todayAdditions(): array
    {
        $out = [];
        foreach (['concerns', 'trends'] as $field) {
            foreach ($this->additions()[$field] as $i => $row) {
                $out[$field][] = ['item_uuid' => Uuid::uuid5(Uuid::NAMESPACE_URL, "https://zephyrus.acumenus.net/nightingale/demo-cohort/v3/$this->alias/$field/$i")->toString()] + $row;
            }
        }

        return $out;
    }

    private function baseContent(string $kind): array
    {
        $s = $this->story;
        $current = $s['current'] - 1;
        $status = static fn (int $i, int $at) => ['status' => $i < $at ? 'completed' : ($i === $at ? 'current' : 'planned'), 'can_change' => $i >= $at];

        return match ($kind) {
            'today' => [
                'headline' => $s['headline'], 'summary' => $s['summary'],
                'schedule' => $this->rows('schedule', 'item_uuid', fn ($r, $i) => [
                    'time_window' => $r[0], 'label' => $r[1], 'status' => $i < 2 ? 'completed' : 'planned',
                    'timing_confidence' => $i < 2 ? 'unknown' : 'estimated', 'can_change' => $i >= 2]),
                'next_steps' => $s['next'], 'questions' => $s['questions'],
            ],
            'pathway' => [
                'headline' => $s['stages'][$current][0], 'summary' => $s['stages'][$current][1],
                'current_stage' => $s['stages'][$current][0],
                'stages' => $this->rows('stages', 'stage_uuid', fn ($r, $i) => ['title' => $r[0], 'summary' => $r[1]] + $status($i, $current)),
                'milestones' => $this->rows('milestones', 'milestone_uuid', fn ($r, $i) => [
                    'title' => $r[0], 'detail' => $r[1]] + $status($i, 2 * $current)),
                'goals' => $this->rows('goals', 'goal_uuid', fn ($r, $i) => ['author_type' => $i ? 'patient' : 'care_team', 'label' => $r, 'status' => 'in_progress']),
                'education' => $this->rows('education', 'item_uuid', fn ($r) => ['title' => $r[0], 'summary' => $r[1]]),
                'questions' => $s['questions'],
            ],
            'pathway_events' => [
                'headline' => 'Your stay so far', 'summary' => $s['events'][3][2],
                'events' => $this->rows('events', 'event_uuid', fn ($r) => [
                    'when' => $r[0], 'title' => $r[1], 'detail' => $r[2], 'category' => 'other', 'status' => 'completed']),
            ],
            'discharge_readiness' => [
                'headline' => 'Getting ready for home', 'summary' => $s['needs'][0],
                'estimated_range' => 'After your team reviews the remaining steps', 'estimated_confidence' => 'unknown',
                'criteria' => $this->rows('criteria', 'item_uuid', fn ($r, $i) => ['label' => $r, 'status' => $i < 2 ? 'met' : 'pending']),
                'unresolved_needs' => $s['needs'],
                'medications' => $this->rows('medicines', 'item_uuid', fn ($r) => ['name' => $r[0], 'purpose' => $r[1]]),
                'follow_up' => $this->rows('followup', 'item_uuid', fn ($r) => ['label' => $r[0], 'when' => $r[1]]),
                'warning_signs' => $s['warnings'],
            ],
            'rounds_summary' => [
                'headline' => $s['rounds'][0][0], 'summary' => $s['rounds'][0][1], 'round_window' => 'Earlier today',
                'topics' => $this->rows('rounds', 'topic_uuid', fn ($r, $i) => ['title' => $r[0], 'summary' => $r[1], 'status' => ['discussed', 'current', 'planned'][$i]]),
                'next_steps' => $s['next'], 'questions' => $s['questions'],
            ],
            'care_team' => [
                'headline' => 'Your care team', 'summary' => $s['team'][0][0].' · '.$s['team'][0][2],
                'members' => $this->rows('team', 'member_uuid', fn ($r) => [
                    'display_name' => $r[0], 'role' => $r[1], 'responsibilities' => [$r[2]], 'contact_route' => 'speak_with_bedside_staff']),
                'communication_options' => ['speak_with_bedside_staff', 'call_button_for_urgent_help'],
            ],
        };
    }
}
