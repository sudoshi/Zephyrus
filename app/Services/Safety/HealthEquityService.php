<?php

namespace App\Services\Safety;

use App\Models\PdsaCycle;
use App\Models\Safety\EncounterEquityProfile;
use App\Models\Unit;
use Illuminate\Support\Collection;

/**
 * Privacy-Governed Health Equity & SDOH Disparity Lens (Joint Commission NPG / CMS).
 *
 * Stratifies ED wait times, boarding hours, SEP-1 compliance, discharge delays,
 * and 30-day readmissions across preferred language / interpreter status,
 * race/ethnicity, payer group, and SDOH barriers.
 *
 * Privacy Guardrail: Any demographic stratum with n < MIN_CELL_SIZE (5) has
 * exact rates suppressed (`suppressed: true`) to prevent patient re-identification.
 */
class HealthEquityService
{
    public const MIN_CELL_SIZE = 5;

    /** @return array<string, mixed> */
    public function lens(?int $unitId = null): array
    {
        $query = EncounterEquityProfile::query();
        if ($unitId !== null) {
            $query->where('unit_id', $unitId);
        }

        $rows = $query->get();

        $baseline = $this->aggregateMetrics($rows);
        $byLanguage = $this->stratify($rows, fn (EncounterEquityProfile $r): string => $r->interpreter_needed
            ? ($r->interpreter_provided ? 'non_english_interpreter_provided' : 'non_english_interpreter_gap')
            : 'english_no_interpreter', [
                'english_no_interpreter' => 'English / No Interpreter Needed',
                'non_english_interpreter_provided' => 'Non-English (Interpreter Provided)',
                'non_english_interpreter_gap' => 'Non-English (Interpreter Gap)',
            ]);

        $byRace = $this->stratify($rows, fn (EncounterEquityProfile $r): string => (string) $r->race_ethnicity_group, [
            'white' => 'White',
            'black_african_american' => 'Black / African American',
            'hispanic_latino' => 'Hispanic / Latino',
            'asian' => 'Asian',
            'aian_nhpi' => 'AI/AN & NHPI',
            'multiracial_other' => 'Multiracial / Other',
            'declined_unknown' => 'Declined / Unknown',
        ]);

        $byPayer = $this->stratify($rows, fn (EncounterEquityProfile $r): string => (string) $r->payer_group, [
            'commercial' => 'Commercial',
            'medicare' => 'Medicare',
            'medicaid' => 'Medicaid',
            'dual_eligible' => 'Dual Eligible',
            'uninsured_self_pay' => 'Uninsured / Self-Pay',
        ]);

        $sdohSummary = $this->stratifySdoh($rows);
        $disparityAlerts = $this->detectDisparities($baseline, $byLanguage, $byRace, $byPayer, $sdohSummary);

        $interpreterNeededCount = $rows->where('interpreter_needed', true)->count();
        $interpreterProvidedCount = $rows->where('interpreter_needed', true)->where('interpreter_provided', true)->count();
        $interpreterCoveragePct = $interpreterNeededCount > 0
            ? round(($interpreterProvidedCount / $interpreterNeededCount) * 100, 1)
            : 100.0;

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
            'privacyGuardrail' => [
                'minCellSize' => self::MIN_CELL_SIZE,
                'policy' => 'Strata with fewer than '.self::MIN_CELL_SIZE.' encounters suppress exact counts and rates to protect patient privacy.',
            ],
            'summary' => [
                'totalCohort' => $rows->count(),
                'interpreterNeededCount' => $interpreterNeededCount,
                'interpreterCoveragePct' => $interpreterCoveragePct,
                'sdohPositiveCount' => $rows->filter(fn (EncounterEquityProfile $r): bool => is_array($r->sdoh_barriers) && count($r->sdoh_barriers) > 0)->count(),
                'activeDisparityAlerts' => count($disparityAlerts),
                'baseline' => $baseline,
            ],
            'disparityAlerts' => $disparityAlerts,
            'strata' => [
                'language' => $byLanguage,
                'raceEthnicity' => $byRace,
                'payer' => $byPayer,
                'sdoh' => $sdohSummary,
            ],
            'units' => $units,
        ];
    }

    /**
     * Create a real prod.pdsa_cycles equity improvement cycle directly from a detected disparity.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function createEquityPdsa(array $data, ?string $ownerName = null): array
    {
        $cycle = PdsaCycle::query()->create([
            'title' => (string) $data['title'],
            'unit_id' => $data['unit_id'] ?? null,
            'status' => 'active',
            'owner' => (string) ($data['owner'] ?? $ownerName ?? 'Health Equity Lead'),
            'objective' => (string) $data['objective'],
            'rationale' => (string) ($data['rationale'] ?? 'Auto-generated from Health Equity & SDOH Disparity Lens.'),
            'prediction' => (string) ($data['prediction'] ?? 'Targeted interpreter/SDOH navigation workflow will close the stratified disparity gap by >= 50% within 45 days.'),
            'started_at' => now(),
            'target_date' => now()->addDays(45)->toDateString(),
            'is_deleted' => false,
        ]);

        return [
            'id' => (int) $cycle->pdsa_cycle_id,
            'title' => $cycle->title,
            'status' => $cycle->status,
            'href' => "/improvement/pdsa/{$cycle->pdsa_cycle_id}",
        ];
    }

    /**
     * @param  Collection<int, EncounterEquityProfile>  $rows
     * @param  callable(EncounterEquityProfile): string  $keyFn
     * @param  array<string, string>  $labels
     * @return list<array<string, mixed>>
     */
    private function stratify(Collection $rows, callable $keyFn, array $labels): array
    {
        $grouped = $rows->groupBy($keyFn);
        $out = [];

        foreach ($labels as $code => $label) {
            /** @var Collection<int, EncounterEquityProfile> $subset */
            $subset = $grouped->get($code, collect());
            $n = $subset->count();
            if ($n === 0) {
                continue;
            }

            if ($n < self::MIN_CELL_SIZE) {
                $out[] = [
                    'code' => $code,
                    'label' => $label,
                    'n' => null,
                    'suppressed' => true,
                    'avgEdWaitMin' => null,
                    'avgBoardingHrs' => null,
                    'sep1CompliancePct' => null,
                    'avgDischargeDelayHrs' => null,
                    'readmission30dPct' => null,
                ];

                continue;
            }

            $agg = $this->aggregateMetrics($subset);
            $out[] = [
                'code' => $code,
                'label' => $label,
                'n' => $n,
                'suppressed' => false,
                ...$agg,
            ];
        }

        return $out;
    }

    /**
     * @param  Collection<int, EncounterEquityProfile>  $rows
     * @return list<array<string, mixed>>
     */
    private function stratifySdoh(Collection $rows): array
    {
        $catalog = [
            'transportation' => 'Transportation Barrier',
            'pharmacy_access' => 'Medication / Pharmacy Access',
            'housing_instability' => 'Housing Instability',
            'food_insecurity' => 'Food Insecurity',
            'caregiver_support' => 'Limited Caregiver / Home Support',
            'health_literacy' => 'Health Literacy / Teach-Back Support',
        ];

        $out = [];
        foreach ($catalog as $code => $label) {
            $subset = $rows->filter(fn (EncounterEquityProfile $r): bool => is_array($r->sdoh_barriers) && in_array($code, $r->sdoh_barriers, true));
            $n = $subset->count();
            if ($n === 0) {
                continue;
            }

            if ($n < self::MIN_CELL_SIZE) {
                $out[] = [
                    'code' => $code,
                    'label' => $label,
                    'n' => null,
                    'suppressed' => true,
                    'avgEdWaitMin' => null,
                    'avgBoardingHrs' => null,
                    'sep1CompliancePct' => null,
                    'avgDischargeDelayHrs' => null,
                    'readmission30dPct' => null,
                ];

                continue;
            }

            $out[] = [
                'code' => $code,
                'label' => $label,
                'n' => $n,
                'suppressed' => false,
                ...$this->aggregateMetrics($subset),
            ];
        }

        return $out;
    }

    /**
     * @param  Collection<int, EncounterEquityProfile>  $rows
     * @return array<string, float|null>
     */
    private function aggregateMetrics(Collection $rows): array
    {
        if ($rows->isEmpty()) {
            return [
                'avgEdWaitMin' => null,
                'avgBoardingHrs' => null,
                'sep1CompliancePct' => null,
                'avgDischargeDelayHrs' => null,
                'readmission30dPct' => null,
            ];
        }

        $edWaits = $rows->pluck('ed_wait_minutes')->filter(fn ($v): bool => $v !== null);
        $boarding = $rows->pluck('boarding_hours')->filter(fn ($v): bool => $v !== null);
        $sep1 = $rows->pluck('sep1_compliant')->filter(fn ($v): bool => $v !== null);
        $dcDelay = $rows->pluck('discharge_delay_hours')->filter(fn ($v): bool => $v !== null);
        $readmit = $rows->where('readmitted_30d', true)->count();

        return [
            'avgEdWaitMin' => $edWaits->isNotEmpty() ? round((float) $edWaits->avg(), 1) : null,
            'avgBoardingHrs' => $boarding->isNotEmpty() ? round((float) $boarding->avg(), 2) : null,
            'sep1CompliancePct' => $sep1->isNotEmpty() ? round(($sep1->filter(fn ($v): bool => (bool) $v)->count() / $sep1->count()) * 100, 1) : null,
            'avgDischargeDelayHrs' => $dcDelay->isNotEmpty() ? round((float) $dcDelay->avg(), 2) : null,
            'readmission30dPct' => round(($readmit / $rows->count()) * 100, 1),
        ];
    }

    /**
     * @param  array<string, float|null>  $baseline
     * @param  list<array<string, mixed>>  $byLanguage
     * @param  list<array<string, mixed>>  $byRace
     * @param  list<array<string, mixed>>  $byPayer
     * @param  list<array<string, mixed>>  $sdoh
     * @return list<array<string, mixed>>
     */
    private function detectDisparities(array $baseline, array $byLanguage, array $byRace, array $byPayer, array $sdoh): array
    {
        $alerts = [];

        $checkGroups = [
            'Language / Interpreter' => $byLanguage,
            'Race / Ethnicity' => $byRace,
            'Payer' => $byPayer,
            'SDOH Barrier' => $sdoh,
        ];

        foreach ($checkGroups as $dimension => $strata) {
            foreach ($strata as $row) {
                if ($row['suppressed']) {
                    continue;
                }

                if ($baseline['avgBoardingHrs'] !== null && $row['avgBoardingHrs'] !== null && ($row['avgBoardingHrs'] - $baseline['avgBoardingHrs']) >= 1.5) {
                    $delta = round($row['avgBoardingHrs'] - $baseline['avgBoardingHrs'], 2);
                    $alerts[] = [
                        'id' => "boarding_{$row['code']}",
                        'dimension' => $dimension,
                        'stratum' => $row['label'],
                        'metric' => 'ED Boarding Hours',
                        'stratumValue' => "{$row['avgBoardingHrs']}h",
                        'baselineValue' => "{$baseline['avgBoardingHrs']}h",
                        'gap' => "+{$delta}h above cohort mean",
                        'severity' => $delta >= 3.0 ? 'critical' : 'warning',
                        'suggestedPdsaTitle' => "Equity PDSA: Reduce ED boarding gap for {$row['label']}",
                        'suggestedObjective' => "Close +{$delta}h boarding disparity for {$row['label']} (n={$row['n']}) through proactive language/navigation escalation.",
                    ];
                }

                if ($baseline['sep1CompliancePct'] !== null && $row['sep1CompliancePct'] !== null && ($baseline['sep1CompliancePct'] - $row['sep1CompliancePct']) >= 10.0) {
                    $delta = round($baseline['sep1CompliancePct'] - $row['sep1CompliancePct'], 1);
                    $alerts[] = [
                        'id' => "sep1_{$row['code']}",
                        'dimension' => $dimension,
                        'stratum' => $row['label'],
                        'metric' => 'SEP-1 Sepsis Compliance',
                        'stratumValue' => "{$row['sep1CompliancePct']}%",
                        'baselineValue' => "{$baseline['sep1CompliancePct']}%",
                        'gap' => "-{$delta} pp below cohort mean",
                        'severity' => 'critical',
                        'suggestedPdsaTitle' => "Equity PDSA: Close SEP-1 sepsis compliance gap for {$row['label']}",
                        'suggestedObjective' => "Eliminate {$delta} pp SEP-1 gap for {$row['label']} (n={$row['n']}) via early triage screening and instant interpreter video access.",
                    ];
                }

                if ($baseline['avgDischargeDelayHrs'] !== null && $row['avgDischargeDelayHrs'] !== null && ($row['avgDischargeDelayHrs'] - $baseline['avgDischargeDelayHrs']) >= 3.0) {
                    $delta = round($row['avgDischargeDelayHrs'] - $baseline['avgDischargeDelayHrs'], 2);
                    $alerts[] = [
                        'id' => "dc_delay_{$row['code']}",
                        'dimension' => $dimension,
                        'stratum' => $row['label'],
                        'metric' => 'Discharge Delay Hours',
                        'stratumValue' => "{$row['avgDischargeDelayHrs']}h",
                        'baselineValue' => "{$baseline['avgDischargeDelayHrs']}h",
                        'gap' => "+{$delta}h discharge delay",
                        'severity' => $delta >= 5.0 ? 'critical' : 'warning',
                        'suggestedPdsaTitle' => "Equity PDSA: Resolve discharge barriers for {$row['label']}",
                        'suggestedObjective' => "Reduce +{$delta}h discharge delay for {$row['label']} (n={$row['n']}) via early SDOH social-work & pharmacy-delivery activation.",
                    ];
                }
            }
        }

        return $alerts;
    }
}
