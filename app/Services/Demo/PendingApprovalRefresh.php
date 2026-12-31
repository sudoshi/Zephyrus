<?php

namespace App\Services\Demo;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use LogicException;

final class PendingApprovalRefresh
{
    public function refresh(DemoClock $clock): void
    {
        // These legacy drafts have no demo-owner column. Never replay them
        // outside the Summit demo, even on a forced refresh.
        if (! config('demo.enabled') || config('hospital.default_facility') !== 'SUMMIT_REGIONAL') {
            return;
        }

        DB::transaction(function () use ($clock): void {
            $drafts = DB::table('ops.approvals as p')
                ->join('ops.actions as a', 'a.action_id', 'p.action_id')
                ->join('ops.recommendations as r', 'r.recommendation_id', 'a.recommendation_id')
                ->where('p.status', 'pending')->whereNull('p.decided_at')->whereNull('p.decided_by_user_id')
                ->whereNull('a.assigned_at')->whereNull('a.assigned_to_user_id')
                ->where('a.status', 'draft')->where('r.status', 'draft')
                ->where(function ($sources) {
                    $sources->where(function ($rules) {
                        $rules->where('r.created_by_source', 'rules:operations_recommendation_service')
                            ->whereNull('p.requested_by_user_id');
                    })->orWhere(function ($eddy) {
                        $eddy->where('r.created_by_source', 'eddy')
                            ->where('r.scope_type', 'patient_flow_4d')
                            ->where('r.recommendation_type', 'eddy_pathway_deviation')
                            ->where('a.action_type', 'flag_pathway_deviation')
                            ->where('a.payload->exception_note', true);
                    });
                })
                ->orderByDesc('p.approval_id')->lockForUpdate()
                ->get(['p.approval_id', 'p.requested_at', 'a.action_id', 'a.due_at', 'a.expires_at', 'r.recommendation_id']);

            $anchor = $clock->anchor()->utc();
            foreach ($drafts as $index => $draft) {
                // Keep the queue ordered and repeatable, within even the shortest
                // demo window. Retain recorded intervals, including absent deadlines.
                $original = CarbonImmutable::parse($draft->requested_at, 'UTC');
                $age = min(45, $index + 1) * 60;
                if ($draft->expires_at !== null) {
                    $ttl = $original->diffInSeconds(CarbonImmutable::parse($draft->expires_at, 'UTC'), false);
                    if ($ttl <= 0) {
                        throw new LogicException('Synthetic approval expires before or at its request.');
                    }
                    $age = min($age, intdiv((int) $ttl, 2));
                }

                $requested = $anchor->subSeconds($age);
                $timestamps = ['created_at' => $requested, 'updated_at' => $anchor];
                DB::table('ops.approvals')->where('approval_id', $draft->approval_id)
                    ->update($timestamps + ['requested_at' => $requested]);
                $shift = $requested->timestamp - $original->timestamp;
                DB::table('ops.actions')->where('action_id', $draft->action_id)->update($timestamps + [
                    'due_at' => $draft->due_at ? CarbonImmutable::parse($draft->due_at, 'UTC')->addSeconds($shift) : null,
                    'expires_at' => $draft->expires_at ? CarbonImmutable::parse($draft->expires_at, 'UTC')->addSeconds($shift) : null,
                ]);
                DB::table('ops.recommendations')->where('recommendation_id', $draft->recommendation_id)->update($timestamps);
            }
        });
    }
}
