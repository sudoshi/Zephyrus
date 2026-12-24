<?php

namespace App\Services\Safety;

use App\Models\Safety\ClinicalHandoff;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyHuddle;
use App\Models\Unit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Structured I-PASS Clinical Handoffs & Tier 1–4 HRO Daily Safety Huddles (Phase 3d).
 *
 * Implements AHRQ / IHI High-Reliability communication standards:
 *   - I-PASS requires Illness severity, Patient summary, Action list,
 *     Situational awareness/contingencies, and explicit Synthesis read-back
 *     by the receiving clinician before acknowledgement closes.
 *   - Tiered Daily Safety Huddles (Tier 1 Unit -> Tier 2 Service Line ->
 *     Tier 3 House -> Tier 4 Executive) track 24h lookback/lookahead, near-miss
 *     Good Catches, upward escalations, and closed-loop frontline feedback.
 */
class HandoffAndHuddleService
{
    /** @return array<string, mixed> */
    public function workspace(?int $unitId = null): array
    {
        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation']);

        $handoffQuery = ClinicalHandoff::query()
            ->active()
            ->with(['fromUnit:unit_id,name,abbreviation', 'toUnit:unit_id,name,abbreviation'])
            ->orderByRaw("CASE status WHEN 'sent' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END")
            ->orderByRaw("CASE illness_severity WHEN 'unstable' THEN 0 WHEN 'watcher' THEN 1 ELSE 2 END")
            ->orderByDesc('sent_at')
            ->limit(50);

        if ($unitId !== null) {
            $handoffQuery->where(function ($q) use ($unitId): void {
                $q->where('from_unit_id', $unitId)->orWhere('to_unit_id', $unitId);
            });
        }

        $handoffs = $handoffQuery->get()->map(fn (ClinicalHandoff $h): array => $this->presentHandoff($h));

        $huddles = HroSafetyHuddle::query()
            ->active()
            ->with(['unit:unit_id,name,abbreviation'])
            ->where('huddle_date', '>=', Carbon::today()->subDays(2)->toDateString())
            ->when($unitId !== null, fn ($q) => $q->where(fn ($inner) => $inner->where('unit_id', $unitId)->orWhereNull('unit_id')))
            ->orderBy('tier')
            ->orderByDesc('huddle_date')
            ->orderByDesc('hro_safety_huddle_id')
            ->limit(30)
            ->get()
            ->map(fn (HroSafetyHuddle $h): array => $this->presentHuddle($h));

        $escalations = HroSafetyEscalation::query()
            ->active()
            ->with(['unit:unit_id,name,abbreviation'])
            ->when($unitId !== null, fn ($q) => $q->where(fn ($inner) => $inner->where('unit_id', $unitId)->orWhereNull('unit_id')))
            ->orderByRaw("CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END")
            ->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn (HroSafetyEscalation $e): array => $this->presentEscalation($e));

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'selectedUnitId' => $unitId,
            'units' => $units->map(fn (Unit $u): array => [
                'unitId' => $u->unit_id,
                'name' => $u->name,
                'abbreviation' => $u->abbreviation,
            ])->all(),
            'summary' => [
                'pendingHandoffs' => $handoffs->where('status', 'sent')->count(),
                'unstableOrWatcherHandoffs' => $handoffs->whereIn('illnessSeverity', ['unstable', 'watcher'])->where('status', '!=', 'acknowledged')->count(),
                'acknowledgedToday' => $handoffs->where('status', 'acknowledged')->count(),
                'openEscalations' => $escalations->whereIn('status', ['open', 'in_progress'])->count(),
                'awaitingFrontlineFeedback' => $escalations->where('status', 'resolved')->count(),
                'goodCatches' => $escalations->where('category', 'good_catch')->count(),
                'tiersActiveToday' => $huddles->where('huddleDate', Carbon::today()->toDateString())->pluck('tier')->unique()->count(),
            ],
            'handoffs' => $handoffs->values()->all(),
            'huddles' => $huddles->values()->all(),
            'escalations' => $escalations->values()->all(),
        ];
    }

    /** @param array<string, mixed> $payload */
    public function createHandoff(array $payload, ?int $userId, ?string $userName): array
    {
        $handoff = ClinicalHandoff::query()->create([
            'handoff_uuid' => (string) Str::uuid(),
            'encounter_id' => $payload['encounter_id'] ?? null,
            'from_unit_id' => $payload['from_unit_id'] ?? null,
            'to_unit_id' => $payload['to_unit_id'] ?? null,
            'patient_ref' => $payload['patient_ref'],
            'handoff_type' => $payload['handoff_type'],
            'illness_severity' => $payload['illness_severity'],
            'patient_summary' => $payload['patient_summary'],
            'action_list' => $payload['action_list'] ?? [],
            'situational_awareness' => $payload['situational_awareness'],
            'status' => 'sent',
            'sender_user_id' => $userId,
            'sender_name' => $userName ?? 'Clinician',
            'sent_at' => now(),
            'is_deleted' => false,
        ]);

        return $this->presentHandoff($handoff->load(['fromUnit:unit_id,name,abbreviation', 'toUnit:unit_id,name,abbreviation']));
    }

    public function acknowledgeHandoff(
        ClinicalHandoff $handoff,
        string $synthesisByReceiver,
        ?int $userId,
        ?string $userName,
    ): array {
        $handoff->update([
            'synthesis_by_receiver' => trim($synthesisByReceiver),
            'status' => 'acknowledged',
            'receiver_user_id' => $userId,
            'receiver_name' => $userName ?? 'Receiving Clinician',
            'acknowledged_at' => now(),
        ]);

        return $this->presentHandoff($handoff->fresh()->load(['fromUnit:unit_id,name,abbreviation', 'toUnit:unit_id,name,abbreviation']));
    }

    /** @param array<string, mixed> $payload */
    public function createHuddle(array $payload, ?int $userId, ?string $userName): array
    {
        $huddle = HroSafetyHuddle::query()->create([
            'huddle_uuid' => (string) Str::uuid(),
            'tier' => (int) $payload['tier'],
            'unit_id' => $payload['unit_id'] ?? null,
            'service_line' => $payload['service_line'] ?? null,
            'shift' => $payload['shift'] ?? 'day',
            'huddle_date' => $payload['huddle_date'] ?? Carbon::today()->toDateString(),
            'status' => 'open',
            'facilitator_name' => $payload['facilitator_name'] ?? $userName ?? 'Huddle Lead',
            'lookback_24h_summary' => $payload['lookback_24h_summary'] ?? null,
            'lookahead_24h_risks' => $payload['lookahead_24h_risks'] ?? null,
            'staffing_safety_status' => $payload['staffing_safety_status'] ?? 'green',
            'equipment_status' => $payload['equipment_status'] ?? 'green',
            'safety_events_count' => (int) ($payload['safety_events_count'] ?? 0),
            'good_catches_count' => (int) ($payload['good_catches_count'] ?? 0),
            'created_by_user_id' => $userId,
            'is_deleted' => false,
        ]);

        return $this->presentHuddle($huddle->load('unit:unit_id,name,abbreviation'));
    }

    public function completeHuddle(HroSafetyHuddle $huddle): array
    {
        $huddle->update([
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        return $this->presentHuddle($huddle->fresh()->load('unit:unit_id,name,abbreviation'));
    }

    /** @param array<string, mixed> $payload */
    public function createEscalation(array $payload, ?int $userId): array
    {
        $escalation = HroSafetyEscalation::query()->create([
            'escalation_uuid' => (string) Str::uuid(),
            'hro_safety_huddle_id' => $payload['hro_safety_huddle_id'] ?? null,
            'source_tier' => (int) ($payload['source_tier'] ?? 1),
            'target_tier' => (int) ($payload['target_tier'] ?? min(4, ((int) ($payload['source_tier'] ?? 1)) + 1)),
            'unit_id' => $payload['unit_id'] ?? null,
            'category' => $payload['category'],
            'severity' => $payload['severity'] ?? 'warning',
            'title' => $payload['title'],
            'description' => $payload['description'] ?? null,
            'owner_name' => $payload['owner_name'] ?? null,
            'status' => 'open',
            'created_by_user_id' => $userId,
            'is_deleted' => false,
        ]);

        return $this->presentEscalation($escalation->load('unit:unit_id,name,abbreviation'));
    }

    public function resolveEscalation(HroSafetyEscalation $escalation, string $resolutionNote, bool $frontlineFeedbackSent = false): array
    {
        $now = now();
        $escalation->update([
            'resolution_note' => trim($resolutionNote),
            'status' => $frontlineFeedbackSent ? 'closed_loop_verified' : 'resolved',
            'resolved_at' => $escalation->resolved_at ?? $now,
            'frontline_feedback_sent_at' => $frontlineFeedbackSent ? $now : $escalation->frontline_feedback_sent_at,
        ]);

        return $this->presentEscalation($escalation->fresh()->load('unit:unit_id,name,abbreviation'));
    }

    public function verifyFrontlineFeedback(HroSafetyEscalation $escalation): array
    {
        $escalation->update([
            'status' => 'closed_loop_verified',
            'frontline_feedback_sent_at' => now(),
            'resolved_at' => $escalation->resolved_at ?? now(),
        ]);

        return $this->presentEscalation($escalation->fresh()->load('unit:unit_id,name,abbreviation'));
    }

    /** @return array<string, mixed> */
    private function presentHandoff(ClinicalHandoff $h): array
    {
        return [
            'handoffUuid' => $h->handoff_uuid,
            'patientRef' => $h->patient_ref,
            'handoffType' => $h->handoff_type,
            'fromUnit' => $h->fromUnit?->abbreviation,
            'toUnit' => $h->toUnit?->abbreviation,
            'illnessSeverity' => $h->illness_severity,
            'patientSummary' => $h->patient_summary,
            'actionList' => $h->action_list ?? [],
            'situationalAwareness' => $h->situational_awareness,
            'synthesisByReceiver' => $h->synthesis_by_receiver,
            'status' => $h->status,
            'senderName' => $h->sender_name,
            'receiverName' => $h->receiver_name,
            'sentAt' => $h->sent_at?->toIso8601String(),
            'acknowledgedAt' => $h->acknowledged_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function presentHuddle(HroSafetyHuddle $h): array
    {
        return [
            'huddleUuid' => $h->huddle_uuid,
            'huddleId' => $h->hro_safety_huddle_id,
            'tier' => $h->tier,
            'unitAbbreviation' => $h->unit?->abbreviation,
            'serviceLine' => $h->service_line,
            'shift' => $h->shift,
            'huddleDate' => $h->huddle_date?->toDateString(),
            'status' => $h->status,
            'facilitatorName' => $h->facilitator_name,
            'lookback24hSummary' => $h->lookback_24h_summary,
            'lookahead24hRisks' => $h->lookahead_24h_risks,
            'staffingSafetyStatus' => $h->staffing_safety_status,
            'equipmentStatus' => $h->equipment_status,
            'safetyEventsCount' => $h->safety_events_count,
            'goodCatchesCount' => $h->good_catches_count,
            'completedAt' => $h->completed_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function presentEscalation(HroSafetyEscalation $e): array
    {
        return [
            'escalationUuid' => $e->escalation_uuid,
            'sourceTier' => $e->source_tier,
            'targetTier' => $e->target_tier,
            'unitAbbreviation' => $e->unit?->abbreviation,
            'category' => $e->category,
            'severity' => $e->severity,
            'title' => $e->title,
            'description' => $e->description,
            'ownerName' => $e->owner_name,
            'status' => $e->status,
            'resolutionNote' => $e->resolution_note,
            'frontlineFeedbackSentAt' => $e->frontline_feedback_sent_at?->toIso8601String(),
            'resolvedAt' => $e->resolved_at?->toIso8601String(),
            'createdAt' => $e->created_at?->toIso8601String(),
        ];
    }
}
