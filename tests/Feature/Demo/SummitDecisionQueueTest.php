<?php

namespace Tests\Feature\Demo;

use App\Services\Demo\DemoClock;
use App\Services\Demo\PendingApprovalRefresh;
use Database\Seeders\CockpitKpiDefinitionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class SummitDecisionQueueTest extends TestCase
{
    use RefreshDatabase;

    public function test_pending_summit_drafts_follow_the_window_and_preserve_deadlines(): void
    {
        config(['demo.enabled' => true]);
        $this->draft();
        $this->draft('eddy');
        $this->draft(ttl: 30);
        $refresh = app(PendingApprovalRefresh::class);
        $previous = null;

        foreach (['2026-12-30T17:00:00Z', '2026-12-30T17:00:00Z', '2027-05-30T17:00:00Z'] as $at) {
            $clock = new DemoClock($at, 2);
            $refresh->refresh($clock);
            $rows = DB::table('ops.approvals as p')
                ->join('ops.actions as a', 'a.action_id', 'p.action_id')
                ->join('ops.recommendations as r', 'r.recommendation_id', 'a.recommendation_id')
                ->where('p.status', 'pending')->orderBy('p.approval_id')
                ->get(['p.requested_at', 'a.due_at', 'a.expires_at', 'p.created_at', 'a.created_at as action_at',
                    'r.created_at as recommendation_at', 'p.updated_at', 'a.updated_at as action_update', 'r.updated_at as recommendation_update']);
            $this->assertCount(3, $rows);
            foreach ($rows as $index => $row) {
                $requested = strtotime($row->requested_at);
                $this->assertGreaterThanOrEqual($clock->windowStart()->timestamp, $requested);
                $this->assertLessThanOrEqual($clock->anchor()->timestamp, $requested);
                foreach ([$row->created_at, $row->action_at, $row->recommendation_at] as $created) {
                    $this->assertSame($row->requested_at, $created);
                }
                foreach ([$row->updated_at, $row->action_update, $row->recommendation_update] as $updated) {
                    $this->assertSame($clock->anchor()->toDateTimeString(), $updated);
                }
                if ($index === 1) {
                    $this->assertNull($row->expires_at);
                    $this->assertNull($row->due_at);
                } else {
                    $this->assertGreaterThan($clock->anchor()->timestamp, strtotime($row->expires_at));
                    $this->assertSame($index === 0 ? 28800 : 30, strtotime($row->expires_at) - $requested);
                    $this->assertSame(15, strtotime($row->due_at) - $requested);
                }
            }
            if ($previous !== null && $at === $previous[0]) {
                $this->assertEquals($previous[1], $rows);
            }
            $previous = [$at, $rows];
        }
    }

    public function test_decisions_other_sources_and_non_demo_drafts_are_untouched(): void
    {
        $this->draft(status: 'approved');
        $this->draft('manual');
        $this->draft('eddy');
        DB::table('ops.actions')->where('action_type', 'flag_pathway_deviation')->update(['payload' => '{}']);
        $refresh = app(PendingApprovalRefresh::class);
        $clock = new DemoClock('2026-12-30T17:00:00Z');
        config(['demo.enabled' => true]);
        $refresh->refresh($clock);
        $this->draft();
        config(['demo.enabled' => false]);
        $refresh->refresh($clock);
        foreach (['approvals', 'actions', 'recommendations'] as $table) {
            $this->assertSame(4, DB::table('ops.'.$table)->where('updated_at', '2026-06-26 12:00:00')->count());
        }
    }

    public function test_owner_defaults_fill_only_supported_gaps_and_preserve_local_ownership(): void
    {
        $this->seed(CockpitKpiDefinitionSeeder::class);
        $metrics = DB::table('ops.metric_definitions');
        $owners = $metrics->pluck('owner', 'metric_key');
        $this->assertSame('Emergency operations', $owners['ed.nedocs']);
        $this->assertSame('Process improvement team', $owners['flow.bottlenecks_active']);
        $this->assertSame('CMO', $owners['quality.sepsis_conformance']);
        $this->assertSame('Hospital@Home', $owners['home.unacked_critical_vitals']);
        $this->assertSame('Quality and throughput', $owners['service.readmit_30d']);
        $this->assertNull($owners['service.cmi']);
        $this->assertCount(11, $owners->filter(fn ($owner) => blank($owner)));
        $metrics->where('metric_key', 'ed.nedocs')->update(['owner' => 'Local desk']);
        DB::table('ops.metric_definitions')->where('metric_key', 'rtdc.available')->update(['owner' => null]);
        $this->seed(CockpitKpiDefinitionSeeder::class);
        $this->assertSame('Local desk', $metrics->value('owner'));
        $this->assertSame('House supervisor', DB::table('ops.metric_definitions')->where('metric_key', 'rtdc.available')->value('owner'));
    }

    private function draft(string $source = 'rules:operations_recommendation_service', string $status = 'pending', int $ttl = 28800): void
    {
        $when = '2026-06-26 12:00:00';
        $dates = ['created_at' => $when, 'updated_at' => $when];
        $eddy = $source === 'eddy';
        $id = DB::table('ops.recommendations')->insertGetId($dates + [
            'recommendation_uuid' => Str::uuid(), 'created_by_source' => $source, 'title' => 'Synthetic review',
            'recommendation_type' => $eddy ? 'eddy_pathway_deviation' : 'bed_pressure',
            'scope_type' => $eddy ? 'patient_flow_4d' : 'hospital',
        ], 'recommendation_id');
        $action = DB::table('ops.actions')->insertGetId($dates + [
            'action_uuid' => Str::uuid(), 'recommendation_id' => $id,
            'action_type' => $eddy ? 'flag_pathway_deviation' : 'review_bed_placement_gap',
            'payload' => json_encode(['exception_note' => $eddy]),
            'due_at' => $eddy ? null : '2026-06-26 12:00:15',
            'expires_at' => $eddy ? null : date('Y-m-d H:i:s', strtotime($when) + $ttl),
        ], 'action_id');
        DB::table('ops.approvals')->insert($dates + [
            'approval_uuid' => Str::uuid(), 'action_id' => $action, 'status' => $status, 'requested_at' => $when,
        ]);
    }
}
