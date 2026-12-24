<?php

namespace App\Services\Safety;

use App\Models\Encounter;
use InvalidArgumentException;

/**
 * Normalizes inbound FHIR R4 Observation resources or Bundles (LOINC-coded
 * inpatient vitals) and routes them into InpatientDeteriorationService for
 * live NEWS2 Scale 1/2 scoring, single-parameter-3 escalation, and SEP-1
 * surveillance.
 */
class InpatientVitalsIngestionService
{
    private const LOINC_MAP = [
        '9279-1' => 'respiratory_rate',
        '2708-6' => 'spo2',
        '59408-5' => 'spo2',
        '8480-6' => 'systolic_bp',
        '8867-4' => 'heart_rate',
        '8310-5' => 'temperature_c',
        '8331-1' => 'temperature_c',
        '3151-8' => 'o2_flow',
        '3150-0' => 'fio2',
        '80288-4' => 'acvpu',
        '9269-2' => 'acvpu',
    ];

    public function __construct(private readonly InpatientDeteriorationService $deterioration) {}

    /**
     * Ingest a FHIR R4 Observation or Bundle of Observations for an encounter.
     *
     * @param  array<string, mixed>  $fhirPayload
     * @return array<string, mixed>
     */
    public function ingestFhirPayload(
        array $fhirPayload,
        ?int $encounterId = null,
        ?int $unitId = null,
        ?string $patientRef = null,
        string $spo2Scale = 'scale_1',
        ?int $userId = null,
    ): array {
        $observations = $this->extractObservations($fhirPayload);
        if ($observations === []) {
            throw new InvalidArgumentException('No FHIR Observation resources found in payload.');
        }

        if ($encounterId !== null) {
            $enc = Encounter::query()->find($encounterId);
            if ($enc !== null) {
                $unitId ??= (int) $enc->unit_id;
                $patientRef ??= (string) ($enc->patient_ref ?? 'ENC-'.$enc->encounter_id);
            }
        }

        if ($unitId === null) {
            throw new InvalidArgumentException('A valid unit_id or encounter_id is required to route inpatient vitals.');
        }

        $vitals = [
            'encounter_id' => $encounterId,
            'unit_id' => $unitId,
            'patient_ref' => $patientRef ?? ('ENC-'.($encounterId ?? 'FHIR')),
            'spo2_scale' => $spo2Scale,
            'supplemental_o2' => false,
            'respiratory_rate' => null,
            'spo2' => null,
            'systolic_bp' => null,
            'heart_rate' => null,
            'temperature_c' => null,
            'acvpu' => null,
            'observed_at' => null,
        ];

        $mappedCount = 0;

        foreach ($observations as $obs) {
            if (! empty($obs['effectiveDateTime']) && $vitals['observed_at'] === null) {
                $vitals['observed_at'] = (string) $obs['effectiveDateTime'];
            }

            // Handle top-level coding
            $mappedCount += $this->applyCodingAndValue(
                $obs['code']['coding'] ?? [],
                $obs['valueQuantity'] ?? null,
                $obs['valueCodeableConcept'] ?? null,
                $obs['valueString'] ?? null,
                $vitals,
            );

            // Handle multi-component Observations (e.g., LOINC 85354-9 Blood Pressure Panel)
            if (isset($obs['component']) && is_array($obs['component'])) {
                foreach ($obs['component'] as $component) {
                    if (! is_array($component)) {
                        continue;
                    }
                    $mappedCount += $this->applyCodingAndValue(
                        $component['code']['coding'] ?? [],
                        $component['valueQuantity'] ?? null,
                        $component['valueCodeableConcept'] ?? null,
                        $component['valueString'] ?? null,
                        $vitals,
                    );
                }
            }
        }

        $recorded = $this->deterioration->recordObservation($vitals, $userId);

        return [
            'observationsParsed' => count($observations),
            'loincFieldsMapped' => $mappedCount,
            'event' => $recorded,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return list<array<string, mixed>>
     */
    private function extractObservations(array $payload): array
    {
        $type = (string) ($payload['resourceType'] ?? '');

        if ($type === 'Observation') {
            return [$payload];
        }

        if ($type === 'Bundle' && isset($payload['entry']) && is_array($payload['entry'])) {
            $out = [];
            foreach ($payload['entry'] as $entry) {
                if (is_array($entry) && isset($entry['resource']) && is_array($entry['resource']) && ($entry['resource']['resourceType'] ?? '') === 'Observation') {
                    $out[] = $entry['resource'];
                }
            }

            return $out;
        }

        return [];
    }

    /**
     * @param  array<int, mixed>  $codings
     * @param  array<string, mixed>|null  $valueQuantity
     * @param  array<string, mixed>|null  $valueCodeable
     * @param  array<string, mixed>  $vitals
     */
    private function applyCodingAndValue(
        array $codings,
        ?array $valueQuantity,
        ?array $valueCodeable,
        ?string $valueString,
        array &$vitals,
    ): int {
        $field = null;
        foreach ($codings as $coding) {
            if (! is_array($coding)) {
                continue;
            }
            $code = (string) ($coding['code'] ?? '');
            if (isset(self::LOINC_MAP[$code])) {
                $field = self::LOINC_MAP[$code];
                break;
            }
        }

        if ($field === null) {
            return 0;
        }

        if ($field === 'acvpu') {
            $raw = strtolower(trim((string) ($valueString ?? $valueCodeable['text'] ?? $valueCodeable['coding'][0]['display'] ?? $valueCodeable['coding'][0]['code'] ?? '')));
            $normalized = match (true) {
                str_contains($raw, 'unresponsive') || $raw === 'u' => 'unresponsive',
                str_contains($raw, 'pain') || $raw === 'p' => 'pain',
                str_contains($raw, 'voice') || $raw === 'v' => 'voice',
                str_contains($raw, 'confus') || $raw === 'c' => 'confusion',
                $raw !== '' => 'alert',
                default => null,
            };
            if ($normalized !== null) {
                $vitals['acvpu'] = $normalized;

                return 1;
            }

            return 0;
        }

        if (! is_array($valueQuantity) || ! isset($valueQuantity['value']) || ! is_numeric($valueQuantity['value'])) {
            return 0;
        }

        $num = (float) $valueQuantity['value'];
        $unit = strtolower((string) ($valueQuantity['unit'] ?? $valueQuantity['code'] ?? ''));

        if ($field === 'o2_flow') {
            if ($num > 0) {
                $vitals['supplemental_o2'] = true;
            }

            return 1;
        }

        if ($field === 'fio2') {
            if ($num > 21) {
                $vitals['supplemental_o2'] = true;
            }

            return 1;
        }

        if ($field === 'temperature_c' && (str_contains($unit, 'f') || $num > 50)) {
            $num = round(($num - 32.0) * 5.0 / 9.0, 1);
        }

        $vitals[$field] = $num;

        return 1;
    }
}
