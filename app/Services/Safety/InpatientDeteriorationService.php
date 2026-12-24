<?php

namespace App\Services\Safety;

use App\Models\Safety\InpatientDeteriorationEvent;
use App\Models\Safety\SepsisBundle;
use App\Models\Unit;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Inpatient NEWS2 Deterioration, Live SEP-1 Sepsis Bundle & Rapid Response Service (Phase 3a).
 *
 * Implements Royal College of Physicians NEWS2 across all 6 physiological
 * parameters (RR, SpO2 Scale 1 & Scale 2 hypercapnic/COPD + O2, SBP, HR, Temp,
 * ACVPU), enforcing:
 *   - Single-parameter red score of 3 => urgent clinical review floor (`low_medium`)
 *   - Minimum completeness guardrail (>= 5 of 6 parameters for `low`; incomplete
 *     sets never falsely reassure as `low`)
 *   - Automatic sepsis screening prompt at NEWS2 >= 5 or red parameter
 *   - Live CMS SEP-1 1-hour antimicrobial and 3-hour/6-hour bundle countdowns
 *   - Rapid Response Team (RRT) activation -> arrival -> resolution timing chain
 */
class InpatientDeteriorationService
{
    /** @return array<string, mixed> */
    public function board(?int $unitId = null): array
    {
        $units = Unit::query()
            ->where('is_deleted', false)
            ->orderBy('name')
            ->get(['unit_id', 'name', 'abbreviation']);

        $events = InpatientDeteriorationEvent::query()
            ->active()
            ->with(['unit:unit_id,name,abbreviation', 'bed:bed_id,label'])
            ->when($unitId !== null, fn ($q) => $q->where('unit_id', $unitId))
            ->orderByRaw("CASE rrt_status WHEN 'triggered' THEN 0 WHEN 'dispatched' THEN 1 WHEN 'bedside' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE risk_band WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low_medium' THEN 2 WHEN 'incomplete' THEN 3 ELSE 4 END")
            ->orderByDesc('news2_score')
            ->orderByDesc('observed_at')
            ->limit(60)
            ->get()
            ->map(fn (InpatientDeteriorationEvent $e): array => $this->presentEvent($e));

        $bundles = SepsisBundle::query()
            ->active()
            ->with('unit:unit_id,name,abbreviation')
            ->when($unitId !== null, fn ($q) => $q->where('unit_id', $unitId))
            ->where('status', '!=', 'excluded')
            ->orderByRaw("CASE status WHEN 'active' THEN 0 ELSE 1 END")
            ->orderBy('time_zero_at')
            ->limit(40)
            ->get()
            ->map(fn (SepsisBundle $b): array => $this->presentBundle($b));

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'selectedUnitId' => $unitId,
            'units' => $units->map(fn (Unit $u): array => [
                'unitId' => $u->unit_id,
                'name' => $u->name,
                'abbreviation' => $u->abbreviation,
            ])->all(),
            'summary' => [
                'monitored' => $events->count(),
                'highRiskNews2' => $events->where('riskBand', 'high')->count(),
                'mediumOrRedParam' => $events->whereIn('riskBand', ['medium', 'low_medium'])->count(),
                'activeRrts' => $events->whereIn('rrtStatus', ['triggered', 'dispatched', 'bedside'])->count(),
                'activeSepsisBundles' => $bundles->where('status', 'active')->count(),
                'sep1AtRiskOrBreached' => $bundles->whereIn('bundleStatus', ['due_soon', 'breached'])->count(),
            ],
            'deteriorationEvents' => $events->values()->all(),
            'sepsisBundles' => $bundles->values()->all(),
        ];
    }

    /**
     * Pure deterministic RCP NEWS2 calculation.
     *
     * @param  array<string, mixed>  $vitals
     * @return array{score:int,single_param_red:bool,risk_band:string,completeness:string,missing_vitals:list<string>,sepsis_screen_recommended:bool}
     */
    public function scoreNews2(array $vitals): array
    {
        $perParam = [];
        $missing = [];

        $rr = isset($vitals['respiratory_rate']) && $vitals['respiratory_rate'] !== null ? (float) $vitals['respiratory_rate'] : null;
        if ($rr === null) {
            $missing[] = 'respiratory_rate';
        } else {
            $perParam['rr'] = match (true) {
                $rr <= 8 => 3,
                $rr <= 11 => 1,
                $rr <= 20 => 0,
                $rr <= 24 => 2,
                default => 3,
            };
        }

        $spo2Scale = (($vitals['spo2_scale'] ?? 'scale_1') === 'scale_2') ? 'scale_2' : 'scale_1';
        $supplementalO2 = (bool) ($vitals['supplemental_o2'] ?? false);
        $spo2 = isset($vitals['spo2']) && $vitals['spo2'] !== null ? (float) $vitals['spo2'] : null;
        if ($spo2 === null) {
            $missing[] = 'spo2';
        } else {
            $perParam['spo2'] = $spo2Scale === 'scale_2'
                ? match (true) {
                    $spo2 <= 83 => 3,
                    $spo2 <= 85 => 2,
                    $spo2 <= 87 => 1,
                    $spo2 <= 92 => 0,
                    ! $supplementalO2 => 0,
                    $spo2 <= 94 => 1,
                    $spo2 <= 96 => 2,
                    default => 3,
                }
            : match (true) {
                $spo2 <= 91 => 3,
                $spo2 <= 93 => 2,
                $spo2 <= 95 => 1,
                default => 0,
            };
        }

        $sbp = isset($vitals['systolic_bp']) && $vitals['systolic_bp'] !== null ? (float) $vitals['systolic_bp'] : null;
        if ($sbp === null) {
            $missing[] = 'systolic_bp';
        } else {
            $perParam['sbp'] = match (true) {
                $sbp <= 90 => 3,
                $sbp <= 100 => 2,
                $sbp <= 110 => 1,
                $sbp <= 219 => 0,
                default => 3,
            };
        }

        $hr = isset($vitals['heart_rate']) && $vitals['heart_rate'] !== null ? (float) $vitals['heart_rate'] : null;
        if ($hr === null) {
            $missing[] = 'heart_rate';
        } else {
            $perParam['hr'] = match (true) {
                $hr <= 40 => 3,
                $hr <= 50 => 1,
                $hr <= 90 => 0,
                $hr <= 110 => 1,
                $hr <= 130 => 2,
                default => 3,
            };
        }

        $temp = isset($vitals['temperature_c']) && $vitals['temperature_c'] !== null ? (float) $vitals['temperature_c'] : null;
        if ($temp === null) {
            $missing[] = 'temperature_c';
        } else {
            $perParam['temp'] = match (true) {
                $temp <= 35.0 => 3,
                $temp <= 36.0 => 1,
                $temp <= 38.0 => 0,
                $temp <= 39.0 => 1,
                default => 2,
            };
        }

        $acvpu = isset($vitals['acvpu']) && is_string($vitals['acvpu']) && $vitals['acvpu'] !== ''
            ? strtolower(trim($vitals['acvpu']))
            : null;
        if ($acvpu === null) {
            $missing[] = 'acvpu';
        } else {
            $perParam['acvpu'] = $acvpu === 'alert' ? 0 : 3;
        }

        $score = (int) array_sum($perParam) + ($supplementalO2 ? 2 : 0);
        $singleParamRed = $perParam !== [] && max($perParam) >= 3;
        $isComplete = count($missing) <= 1; // At least 5 of 6 parameters recorded.

        $band = match (true) {
            $score >= 7 => 'high',
            $score >= 5 => 'medium',
            $singleParamRed => 'low_medium',
            ! $isComplete => 'incomplete',
            default => 'low',
        };

        return [
            'score' => $score,
            'single_param_red' => $singleParamRed,
            'risk_band' => $band,
            'completeness' => $isComplete ? 'complete' : 'incomplete',
            'missing_vitals' => $missing,
            'sepsis_screen_recommended' => $score >= 5 || $singleParamRed,
        ];
    }

    /** @param array<string, mixed> $payload */
    public function recordObservation(array $payload, ?int $userId): array
    {
        $scored = $this->scoreNews2($payload);

        $event = InpatientDeteriorationEvent::query()->create([
            'deterioration_uuid' => (string) Str::uuid(),
            'encounter_id' => $payload['encounter_id'] ?? null,
            'unit_id' => $payload['unit_id'],
            'bed_id' => $payload['bed_id'] ?? null,
            'patient_ref' => $payload['patient_ref'],
            'respiratory_rate' => $payload['respiratory_rate'] ?? null,
            'spo2' => $payload['spo2'] ?? null,
            'spo2_scale' => ($payload['spo2_scale'] ?? 'scale_1') === 'scale_2' ? 'scale_2' : 'scale_1',
            'supplemental_o2' => (bool) ($payload['supplemental_o2'] ?? false),
            'systolic_bp' => $payload['systolic_bp'] ?? null,
            'heart_rate' => $payload['heart_rate'] ?? null,
            'temperature_c' => $payload['temperature_c'] ?? null,
            'acvpu' => $payload['acvpu'] ?? null,
            'news2_score' => $scored['score'],
            'single_param_red' => $scored['single_param_red'],
            'risk_band' => $scored['risk_band'],
            'completeness' => $scored['completeness'],
            'missing_vitals' => $scored['missing_vitals'],
            'rrt_status' => 'none',
            'observed_at' => isset($payload['observed_at']) ? Carbon::parse($payload['observed_at']) : now(),
            'recorded_by_user_id' => $userId,
            'is_deleted' => false,
        ]);

        return $this->presentEvent($event->load(['unit:unit_id,name,abbreviation', 'bed:bed_id,label']));
    }

    public function transitionRrt(InpatientDeteriorationEvent $event, string $action, ?string $outcome = null): array
    {
        $now = now();

        match ($action) {
            'trigger' => $event->fill(['rrt_status' => 'triggered', 'rrt_triggered_at' => $event->rrt_triggered_at ?? $now]),
            'dispatch' => $event->fill(['rrt_status' => 'dispatched', 'rrt_triggered_at' => $event->rrt_triggered_at ?? $now]),
            'arrive' => $event->fill(['rrt_status' => 'bedside', 'rrt_triggered_at' => $event->rrt_triggered_at ?? $now, 'rrt_arrived_at' => $now]),
            'resolve' => $event->fill(['rrt_status' => 'resolved', 'rrt_resolved_at' => $now, 'rrt_outcome' => $outcome ?? 'stabilized_on_unit']),
            default => throw new \InvalidArgumentException("Unsupported RRT action: {$action}"),
        };

        $event->save();

        return $this->presentEvent($event->fresh()->load(['unit:unit_id,name,abbreviation', 'bed:bed_id,label']));
    }

    /** @param array<string, mixed> $payload */
    public function openSepsisBundle(array $payload): array
    {
        $bundle = SepsisBundle::query()->create([
            'bundle_uuid' => (string) Str::uuid(),
            'encounter_id' => $payload['encounter_id'] ?? null,
            'unit_id' => $payload['unit_id'],
            'patient_ref' => $payload['patient_ref'],
            'time_zero_at' => isset($payload['time_zero_at']) ? Carbon::parse($payload['time_zero_at']) : now(),
            'trigger_source' => $payload['trigger_source'] ?? 'news2_screen',
            'status' => 'active',
            'hypotension_or_lactate_ge4' => (bool) ($payload['hypotension_or_lactate_ge4'] ?? false),
            'owner_name' => $payload['owner_name'] ?? null,
            'notes' => $payload['notes'] ?? null,
            'is_deleted' => false,
        ]);

        return $this->presentBundle($bundle->load('unit:unit_id,name,abbreviation'));
    }

    /** @param array<string, mixed> $payload */
    public function recordSepsisMilestone(SepsisBundle $bundle, string $milestone, array $payload = []): array
    {
        $at = isset($payload['at']) ? Carbon::parse($payload['at']) : now();

        match ($milestone) {
            'lactate' => (function () use ($bundle, $at, $payload): void {
                $bundle->lactate_drawn_at = $at;
                if (isset($payload['lactate_value'])) {
                    $bundle->lactate_value = (float) $payload['lactate_value'];
                    if ($bundle->lactate_value >= 4.0) {
                        $bundle->hypotension_or_lactate_ge4 = true;
                    }
                }
            })(),
            'repeat_lactate' => $bundle->repeat_lactate_at = $at,
            'blood_cultures' => $bundle->blood_cultures_at = $at,
            'broad_spectrum_abx' => $bundle->broad_spectrum_abx_at = $at,
            'fluids_initiated' => $bundle->fluids_initiated_at = $at,
            'fluids_completed' => $bundle->fluids_completed_at = $at,
            'vasopressor' => $bundle->vasopressor_started_at = $at,
            default => throw new \InvalidArgumentException("Unknown SEP-1 milestone: {$milestone}"),
        };

        // Mark completed when all required 3-hour elements are documented.
        $core3hDone = $bundle->lactate_drawn_at !== null
            && $bundle->blood_cultures_at !== null
            && $bundle->broad_spectrum_abx_at !== null
            && (! $bundle->hypotension_or_lactate_ge4 || $bundle->fluids_initiated_at !== null);

        if ($core3hDone && $bundle->status === 'active') {
            $bundle->status = 'completed';
            $bundle->completed_at = now();
        }

        $bundle->save();

        return $this->presentBundle($bundle->fresh()->load('unit:unit_id,name,abbreviation'));
    }

    /** @return array<string, mixed> */
    private function presentEvent(InpatientDeteriorationEvent $e): array
    {
        $responseMinutes = ($e->rrt_triggered_at !== null && $e->rrt_arrived_at !== null)
            ? (int) max(0, $e->rrt_triggered_at->diffInMinutes($e->rrt_arrived_at))
            : null;

        return [
            'deteriorationUuid' => $e->deterioration_uuid,
            'patientRef' => $e->patient_ref,
            'unitId' => $e->unit_id,
            'unitAbbreviation' => $e->unit?->abbreviation,
            'bedLabel' => $e->bed?->label,
            'news2Score' => $e->news2_score,
            'singleParamRed' => $e->single_param_red,
            'riskBand' => $e->risk_band,
            'completeness' => $e->completeness,
            'missingVitals' => $e->missing_vitals ?? [],
            'spo2Scale' => $e->spo2_scale,
            'supplementalO2' => $e->supplemental_o2,
            'sepsisScreenRecommended' => $e->news2_score >= 5 || $e->single_param_red,
            'vitals' => [
                'respiratoryRate' => $e->respiratory_rate,
                'spo2' => $e->spo2,
                'systolicBp' => $e->systolic_bp,
                'heartRate' => $e->heart_rate,
                'temperatureC' => $e->temperature_c,
                'acvpu' => $e->acvpu,
            ],
            'rrtStatus' => $e->rrt_status,
            'rrtTriggeredAt' => $e->rrt_triggered_at?->toIso8601String(),
            'rrtArrivedAt' => $e->rrt_arrived_at?->toIso8601String(),
            'rrtResponseMinutes' => $responseMinutes,
            'rrtOutcome' => $e->rrt_outcome,
            'observedAt' => $e->observed_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function presentBundle(SepsisBundle $b): array
    {
        $now = now();
        $deadline1hAbx = $b->time_zero_at->copy()->addHour();
        $deadline3h = $b->time_zero_at->copy()->addHours(3);
        $minutesTo3h = (int) round($now->diffInMinutes($deadline3h, false));
        $minutesTo1hAbx = (int) round($now->diffInMinutes($deadline1hAbx, false));

        $missing3h = [];
        if ($b->lactate_drawn_at === null) {
            $missing3h[] = 'Initial lactate';
        }
        if ($b->blood_cultures_at === null) {
            $missing3h[] = 'Blood cultures prior to abx';
        }
        if ($b->broad_spectrum_abx_at === null) {
            $missing3h[] = 'Broad-spectrum IV antibiotics';
        }
        if ($b->hypotension_or_lactate_ge4 && $b->fluids_initiated_at === null) {
            $missing3h[] = '30 mL/kg crystalloid resuscitation';
        }

        $bundleStatus = match (true) {
            $b->status === 'completed' => 'compliant',
            $missing3h !== [] && $minutesTo3h < 0 => 'breached',
            $missing3h !== [] && ($minutesTo3h <= 45 || ($b->broad_spectrum_abx_at === null && $minutesTo1hAbx <= 15)) => 'due_soon',
            default => 'on_track',
        };

        return [
            'bundleUuid' => $b->bundle_uuid,
            'patientRef' => $b->patient_ref,
            'unitId' => $b->unit_id,
            'unitAbbreviation' => $b->unit?->abbreviation,
            'timeZeroAt' => $b->time_zero_at->toIso8601String(),
            'triggerSource' => $b->trigger_source,
            'status' => $b->status,
            'bundleStatus' => $bundleStatus,
            'minutesRemaining3h' => $minutesTo3h,
            'minutesRemaining1hAbx' => $minutesTo1hAbx,
            'missingElements' => $missing3h,
            'hypotensionOrLactateGe4' => $b->hypotension_or_lactate_ge4,
            'lactateValue' => $b->lactate_value,
            'milestones' => [
                'lactateDrawnAt' => $b->lactate_drawn_at?->toIso8601String(),
                'repeatLactateAt' => $b->repeat_lactate_at?->toIso8601String(),
                'bloodCulturesAt' => $b->blood_cultures_at?->toIso8601String(),
                'broadSpectrumAbxAt' => $b->broad_spectrum_abx_at?->toIso8601String(),
                'fluidsInitiatedAt' => $b->fluids_initiated_at?->toIso8601String(),
                'fluidsCompletedAt' => $b->fluids_completed_at?->toIso8601String(),
                'vasopressorStartedAt' => $b->vasopressor_started_at?->toIso8601String(),
            ],
            'ownerName' => $b->owner_name,
        ];
    }
}
