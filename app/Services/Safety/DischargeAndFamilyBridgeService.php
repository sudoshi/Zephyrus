<?php

namespace App\Services\Safety;

use App\Models\Encounter;
use App\Models\Safety\FamilySafetyEscalation;
use App\Models\Safety\HroSafetyEscalation;
use App\Models\Safety\HroSafetyEvent;
use App\Models\Unit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Discharge-Clock Precision, Yale-Style EDD Red/Yellow/Green 11:00 AM Smoothing,
 * Virtual Discharge Nurse (VDN) Assignments, and Nightingale "Condition Help"
 * Patient/Family Safety Escalation Bridge.
 */
class DischargeAndFamilyBridgeService
{
    /** @return array<string, mixed> */
    public function workspace(?int $unitId = null): array
    {
        $encQuery = DB::table('prod.encounters as e')
            ->join('prod.units as u', 'u.unit_id', '=', 'e.unit_id')
            ->where('e.status', 'active')
            ->where('e.is_deleted', false)
            ->where('u.is_deleted', false)
            ->select([
                'e.encounter_id',
                'e.patient_ref',
                'e.unit_id',
                'u.name as unit_name',
                'u.abbreviation as unit_code',
                'e.admitted_at',
                'e.expected_discharge_date',
                'e.discharge_order_at',
                'e.external_bed_assigned_at',
                'e.edd_status',
                'e.target_discharge_before_11am',
                'e.virtual_discharge_nurse_assigned',
                'e.teach_back_completed_at',
                'e.acuity_tier',
            ]);

        if ($unitId !== null) {
            $encQuery->where('e.unit_id', $unitId);
        }

        $encounters = $encQuery
            ->orderByRaw("CASE e.edd_status WHEN 'green' THEN 1 WHEN 'yellow' THEN 2 ELSE 3 END")
            ->orderBy('e.expected_discharge_date')
            ->limit(80)
            ->get();

        $allActiveQuery = DB::table('prod.encounters')
            ->where('status', 'active')
            ->where('is_deleted', false);
        if ($unitId !== null) {
            $allActiveQuery->where('unit_id', $unitId);
        }
        $allActive = $allActiveQuery->get([
            'edd_status',
            'target_discharge_before_11am',
            'virtual_discharge_nurse_assigned',
            'discharge_order_at',
            'external_bed_assigned_at',
            'teach_back_completed_at',
        ]);

        $greenCount = $allActive->where('edd_status', 'green')->count();
        $yellowCount = $allActive->where('edd_status', 'yellow')->count();
        $redCount = $allActive->where('edd_status', 'red')->count();
        $before11amCount = $allActive->where('target_discharge_before_11am', true)->count();
        $vdnCount = $allActive->where('virtual_discharge_nurse_assigned', true)->count();
        $teachBackCount = $allActive->filter(fn (object $r): bool => $r->teach_back_completed_at !== null)->count();
        $ordersPendingCount = $allActive->filter(fn (object $r): bool => $r->discharge_order_at !== null)->count();
        $totalActive = max(1, $allActive->count());

        $orderLagMinutes = $allActive
            ->filter(fn (object $r): bool => $r->discharge_order_at !== null)
            ->map(fn (object $r): int => max(0, (int) Carbon::parse($r->discharge_order_at)->diffInMinutes(now())));

        $avgOrderClockMin = $orderLagMinutes->isNotEmpty() ? round((float) $orderLagMinutes->avg(), 1) : null;

        $escQuery = FamilySafetyEscalation::query()
            ->with(['unit:unit_id,name,abbreviation', 'hroEscalation:hro_safety_escalation_id,status,target_tier'])
            ->orderByRaw("CASE WHEN status = 'resolved' THEN 2 ELSE 1 END")
            ->orderByDesc('created_at');

        if ($unitId !== null) {
            $escQuery->where('unit_id', $unitId);
        }

        $escalations = $escQuery->limit(60)->get();

        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation'])
            ->map(fn (Unit $u): array => [
                'id' => (int) $u->unit_id,
                'name' => $u->name,
                'code' => $u->abbreviation,
            ])
            ->values()
            ->all();

        return [
            'generatedAt' => now()->toIso8601String(),
            'summary' => [
                'activeEncounters' => $allActive->count(),
                'eddGreen' => $greenCount,
                'eddYellow' => $yellowCount,
                'eddRed' => $redCount,
                'before11amTargetCount' => $before11amCount,
                'before11amSharePct' => round(($before11amCount / $totalActive) * 100, 1),
                'vdnAssignedCount' => $vdnCount,
                'teachBackCompletionPct' => round(($teachBackCount / $totalActive) * 100, 1),
                'activeDischargeOrders' => $ordersPendingCount,
                'avgDischargeOrderWaitMin' => $avgOrderClockMin,
                'openConditionHelp' => $escalations->filter(fn (FamilySafetyEscalation $e): bool => $e->status !== 'resolved')->count(),
                'statConditionHelpOpen' => $escalations->filter(fn (FamilySafetyEscalation $e): bool => $e->status !== 'resolved' && $e->urgency === 'condition_help_stat')->count(),
            ],
            'encounters' => $encounters->map(function (object $e): array {
                $orderWaitMin = $e->discharge_order_at
                    ? max(0, (int) Carbon::parse($e->discharge_order_at)->diffInMinutes(now()))
                    : null;

                return [
                    'encounterId' => (int) $e->encounter_id,
                    'patientRef' => (string) ($e->patient_ref ?? 'ENC-'.$e->encounter_id),
                    'unitId' => (int) $e->unit_id,
                    'unitName' => (string) $e->unit_name,
                    'unitCode' => $e->unit_code ? (string) $e->unit_code : null,
                    'admittedAt' => $e->admitted_at ? Carbon::parse($e->admitted_at)->toIso8601String() : null,
                    'expectedDischargeDate' => $e->expected_discharge_date ? (string) $e->expected_discharge_date : null,
                    'dischargeOrderAt' => $e->discharge_order_at ? Carbon::parse($e->discharge_order_at)->toIso8601String() : null,
                    'orderWaitMinutes' => $orderWaitMin,
                    'externalBedAssignedAt' => $e->external_bed_assigned_at ? Carbon::parse($e->external_bed_assigned_at)->toIso8601String() : null,
                    'eddStatus' => (string) ($e->edd_status ?? 'yellow'),
                    'targetBefore11am' => (bool) $e->target_discharge_before_11am,
                    'virtualDischargeNurseAssigned' => (bool) $e->virtual_discharge_nurse_assigned,
                    'teachBackCompletedAt' => $e->teach_back_completed_at ? Carbon::parse($e->teach_back_completed_at)->toIso8601String() : null,
                ];
            })->values()->all(),
            'familyEscalations' => $escalations->map(fn (FamilySafetyEscalation $esc): array => $this->serializeEscalation($esc))->values()->all(),
            'units' => $units,
        ];
    }

    /** @param array<string, mixed> $data */
    public function updateDischargeClock(Encounter $encounter, array $data): array
    {
        $updates = [];

        if (array_key_exists('edd_status', $data)) {
            $updates['edd_status'] = (string) $data['edd_status'];
        }
        if (array_key_exists('target_discharge_before_11am', $data)) {
            $updates['target_discharge_before_11am'] = (bool) $data['target_discharge_before_11am'];
        }
        if (array_key_exists('virtual_discharge_nurse_assigned', $data)) {
            $updates['virtual_discharge_nurse_assigned'] = (bool) $data['virtual_discharge_nurse_assigned'];
        }
        if (! empty($data['stamp_discharge_order'])) {
            $updates['discharge_order_at'] = now();
        }
        if (! empty($data['stamp_external_bed_assigned'])) {
            $updates['external_bed_assigned_at'] = now();
        }
        if (! empty($data['mark_teach_back_complete'])) {
            $updates['teach_back_completed_at'] = now();
        }

        if ($updates !== []) {
            $encounter->update($updates);
        }

        return [
            'encounterId' => (int) $encounter->encounter_id,
            'eddStatus' => (string) $encounter->edd_status,
            'targetBefore11am' => (bool) $encounter->target_discharge_before_11am,
            'virtualDischargeNurseAssigned' => (bool) $encounter->virtual_discharge_nurse_assigned,
            'dischargeOrderAt' => $encounter->discharge_order_at?->toIso8601String(),
            'externalBedAssignedAt' => $encounter->external_bed_assigned_at?->toIso8601String(),
            'teachBackCompletedAt' => $encounter->teach_back_completed_at?->toIso8601String(),
        ];
    }

    /**
     * Record a Nightingale / bedside family "Condition Help" safety concern and
     * automatically bridge it into the Tier 1/2 HRO Daily Safety Huddle queue
     * (and for STAT Condition-Help, also into the HRO Learning Ledger).
     *
     * @param  array<string, mixed>  $data
     */
    public function recordFamilyEscalation(array $data, ?int $userId = null): array
    {
        return DB::transaction(function () use ($data, $userId): array {
            $unitId = $data['unit_id'] ?? null;
            if ($unitId === null && ! empty($data['encounter_id'])) {
                $unitId = DB::table('prod.encounters')
                    ->where('encounter_id', $data['encounter_id'])
                    ->value('unit_id');
            }

            $urgency = (string) ($data['urgency'] ?? 'urgent');
            $severity = match ($urgency) {
                'condition_help_stat' => 'critical',
                'urgent' => 'warning',
                default => 'watch',
            };

            $hroEscalation = HroSafetyEscalation::query()->create([
                'escalation_uuid' => (string) Str::uuid(),
                'source_tier' => 1,
                'target_tier' => $urgency === 'condition_help_stat' ? 3 : 2,
                'unit_id' => $unitId,
                'category' => 'patient_safety',
                'severity' => $severity,
                'title' => 'Family Speak-Up ('.str_replace('_', ' ', (string) $data['concern_category']).')',
                'description' => (string) $data['summary'],
                'owner_name' => $urgency === 'condition_help_stat' ? 'House Supervisor / RRT' : 'Unit Charge RN',
                'status' => 'open',
                'created_by_user_id' => $userId,
                'is_deleted' => false,
            ]);

            $safetyEventId = null;
            if ($urgency === 'condition_help_stat') {
                $ev = HroSafetyEvent::query()->create([
                    'event_code' => 'CHLP-'.now()->format('Ymd').'-'.strtoupper(Str::random(5)),
                    'unit_id' => $unitId,
                    'encounter_id' => $data['encounter_id'] ?? null,
                    'event_type' => 'condition_help',
                    'harm_level' => 'A_unsafe_condition',
                    'category' => $data['concern_category'] === 'clinical_worsening' ? 'deterioration' : 'handoff',
                    'summary' => '[Nightingale Condition Help] '.(string) $data['summary'],
                    'reported_by_role' => 'patient_family',
                    'reported_by' => $userId,
                    'anonymous' => false,
                    'status' => 'reported',
                    'reported_at' => now(),
                ]);
                $safetyEventId = $ev->hro_safety_event_id;
            }

            $esc = FamilySafetyEscalation::query()->create([
                'encounter_id' => $data['encounter_id'] ?? null,
                'unit_id' => $unitId,
                'source_channel' => (string) ($data['source_channel'] ?? 'nightingale_app'),
                'concern_category' => (string) $data['concern_category'],
                'urgency' => $urgency,
                'summary' => (string) $data['summary'],
                'teach_back_gap' => (bool) ($data['teach_back_gap'] ?? false),
                'status' => 'open',
                'escalated_hro_escalation_id' => $hroEscalation->hro_safety_escalation_id,
                'linked_safety_event_id' => $safetyEventId,
            ]);

            $esc->load(['unit:unit_id,name,abbreviation', 'hroEscalation:hro_safety_escalation_id,status,target_tier']);

            return $this->serializeEscalation($esc);
        });
    }

    /** @param array<string, mixed> $data */
    public function transitionFamilyEscalation(FamilySafetyEscalation $escalation, array $data, ?int $userId = null): array
    {
        $status = (string) $data['status'];
        $updates = ['status' => $status];

        if ($status === 'acknowledged' && $escalation->acknowledged_at === null) {
            $updates['acknowledged_by'] = $userId;
            $updates['acknowledged_at'] = now();
        }

        if ($status === 'resolved') {
            $updates['resolved_by'] = $userId;
            $updates['resolved_at'] = now();
            $updates['resolution_note'] = $data['resolution_note'] ?? $escalation->resolution_note;

            if ($escalation->escalated_hro_escalation_id) {
                HroSafetyEscalation::query()
                    ->where('hro_safety_escalation_id', $escalation->escalated_hro_escalation_id)
                    ->update([
                        'status' => 'closed_loop_verified',
                        'resolution_note' => $updates['resolution_note'] ?? 'Resolved with patient/family at bedside.',
                        'resolved_at' => now(),
                        'frontline_feedback_sent_at' => now(),
                    ]);
            }
        }

        $escalation->update($updates);
        $escalation->load(['unit:unit_id,name,abbreviation', 'hroEscalation:hro_safety_escalation_id,status,target_tier']);

        return $this->serializeEscalation($escalation);
    }

    /** @return array<string, mixed> */
    private function serializeEscalation(FamilySafetyEscalation $esc): array
    {
        return [
            'id' => (int) $esc->family_safety_escalation_id,
            'encounterId' => $esc->encounter_id ? (int) $esc->encounter_id : null,
            'unitId' => $esc->unit_id ? (int) $esc->unit_id : null,
            'unitName' => $esc->unit?->name ?? 'Unassigned Unit',
            'sourceChannel' => $esc->source_channel,
            'concernCategory' => $esc->concern_category,
            'urgency' => $esc->urgency,
            'summary' => $esc->summary,
            'teachBackGap' => (bool) $esc->teach_back_gap,
            'status' => $esc->status,
            'hroEscalationId' => $esc->escalated_hro_escalation_id ? (int) $esc->escalated_hro_escalation_id : null,
            'hroTargetTier' => $esc->hroEscalation?->target_tier ? (int) $esc->hroEscalation->target_tier : null,
            'hroEscalationStatus' => $esc->hroEscalation?->status,
            'linkedSafetyEventId' => $esc->linked_safety_event_id ? (int) $esc->linked_safety_event_id : null,
            'acknowledgedAt' => $esc->acknowledged_at?->toIso8601String(),
            'resolvedAt' => $esc->resolved_at?->toIso8601String(),
            'resolutionNote' => $esc->resolution_note,
            'createdAt' => $esc->created_at?->toIso8601String(),
        ];
    }
}
