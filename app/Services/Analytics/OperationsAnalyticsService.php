<?php

namespace App\Services\Analytics;

use App\Services\Cockpit\StatusEngine;
use App\Services\Demo\FacilityTime;
use App\Services\Ops\InterventionAttributionService;
use App\Services\Ops\OperationsRecommendationService;
use App\Services\Ops\OperationsSimulationService;
use App\Services\Rtdc\HouseCensusService;
use App\Services\Transport\TransportOperationsService;
use App\Support\Operations\DurationFormatter;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OperationsAnalyticsService
{
    private const NO_CENSUS = 'No staffed beds are recorded in the unit census';

    private const NO_PREDICTIONS = 'No RTDC predictions are recorded for today';

    public function __construct(
        private readonly MetricLineageService $lineage,
        private readonly DataQualityAgentService $dataQualityAgent,
        private readonly OperationsRecommendationService $recommendations,
        private readonly OperationsSimulationService $simulations,
        private readonly InterventionAttributionService $attribution,
        private readonly HouseCensusService $houseCensus,
        private readonly StatusEngine $statusEngine,
    ) {}

    public function overview(): array
    {
        $live = $this->liveSummary();
        $forecast = $this->predictionSummary();
        $hasCensus = $live['staffedBeds'] > 0;
        $hasForecast = $hasCensus && $forecast['predictionCount'] > 0;
        $quality = $this->dataQualityPayload();
        $sources = $this->sourceMap();
        $sourceDomains = collect($sources)->where('recordCount', '>', 0)->count();
        $trustPct = $quality['summary']['total'] > 0
            ? (int) round($quality['summary']['passing'] / $quality['summary']['total'] * 100)
            : 0;

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'hub',
            'metrics' => [
                $this->metricTile(
                    'Live Signal Coverage',
                    $sourceDomains,
                    'domains',
                    $sourceDomains >= 5 ? 'success' : 'warning',
                    'Operational domains with records currently available to the engine'
                ),
                $this->metricTile(
                    'System Strain',
                    $hasCensus ? $live['strainScore'] : null,
                    '/100',
                    $this->bandHighBad($live['strainScore'], 75, 50),
                    $hasCensus
                        ? "{$live['occupancyPct']}% occupancy, {$live['edBoarding']} ED boarders, {$live['pendingAdmits']} pending admits"
                        : self::NO_CENSUS
                ),
                $this->metricTile(
                    'Net Bed Forecast',
                    $hasForecast ? $forecast['netBedForecast'] : null,
                    'beds',
                    $forecast['netBedForecast'] < 0 ? 'critical' : ($forecast['netBedForecast'] <= 3 ? 'warning' : 'success'),
                    $hasForecast
                        ? "{$forecast['demandExpected']} expected demand minus {$forecast['weightedDischarges']} weighted discharges"
                        : ($hasCensus ? self::NO_PREDICTIONS : self::NO_CENSUS)
                ),
                $this->metricTile(
                    'Data Trust',
                    $trustPct,
                    '%',
                    $trustPct >= 80 ? 'success' : ($trustPct >= 60 ? 'warning' : 'critical'),
                    "{$quality['summary']['passing']} of {$quality['summary']['total']} governance checks passing"
                ),
            ],
            'liveSummary' => $live,
            'predictiveSummary' => $forecast,
            'dataQuality' => $quality,
            'actionQueue' => $this->actionQueue($live, $forecast),
            'sourceMap' => $sources,
        ];
    }

    public function live(): array
    {
        $live = $this->liveSummary();
        $forecast = $this->predictionSummary();
        $hasCensus = $live['staffedBeds'] > 0;

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'live',
            'metrics' => [
                $this->metricTile('House Occupancy', $hasCensus ? $live['occupancyPct'] : null, '%', $this->bandHighBad($live['occupancyPct'], 92, 85), $hasCensus ? 'Staffed beds occupied from latest unit census snapshots' : self::NO_CENSUS),
                $this->metricTile('Net Bed Position', $hasCensus ? $live['netBeds'] : null, 'beds', $live['netBeds'] < 0 ? 'critical' : ($live['netBeds'] <= 3 ? 'warning' : 'success'), $hasCensus ? 'Available staffed beds minus pending bed requests' : self::NO_CENSUS),
                $this->metricTile('ED Boarding', $live['edBoarding'], 'pts', $live['edBoarding'] >= 6 ? 'critical' : ($live['edBoarding'] > 0 ? 'warning' : 'success'), 'Admitted ED patients without an assigned inpatient bed'),
                $this->metricTile('Transport At Risk', $live['transportAtRisk'], 'moves', $live['transportAtRisk'] > 0 ? 'warning' : 'success', 'Active stat or overdue transport requests'),
            ],
            'summary' => $live,
            'units' => $live['units'],
            'actionQueue' => $this->actionQueue($live, $forecast),
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function retrospective(): array
    {
        $start = Carbon::now()->subDays(30);
        $edTotal = (int) DB::table('prod.ed_visits')
            ->where('arrived_at', '>=', $start)
            ->where('is_deleted', false)
            ->count();
        $lwbs = (int) DB::table('prod.ed_visits')
            ->where('arrived_at', '>=', $start)
            ->where('disposition', 'lwbs')
            ->where('is_deleted', false)
            ->count();
        $lwbsPct = $edTotal > 0 ? round($lwbs / $edTotal * 100, 1) : null;
        $doorToProvider = $this->medianMinutes(
            'SELECT percentile_cont(0.5) WITHIN GROUP (
                    ORDER BY EXTRACT(EPOCH FROM provider_seen_at - arrived_at) / 60
                ) AS med_min
             FROM prod.ed_visits
             WHERE provider_seen_at IS NOT NULL
               AND arrived_at >= ?
               AND is_deleted = false',
            [$start->toDateTimeString()]
        );
        $orCases = (int) DB::table('prod.or_cases')
            ->where('surgery_date', '>=', $start->toDateString())
            ->where('is_deleted', false)
            ->count();
        $blockAverage = DB::table('prod.block_utilization')
            ->where('date', '>=', $start->toDateString())
            ->where('is_deleted', false)
            ->avg('utilization_percentage');
        $blockUtil = $blockAverage === null ? null : (int) round((float) $blockAverage);
        $completedPdsa = (int) DB::table('prod.pdsa_cycles')
            ->where('status', 'completed')
            ->where('completed_at', '>=', $start)
            ->where('is_deleted', false)
            ->count();

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'retrospective',
            'metrics' => [
                $this->metricTile('ED Visits', $edTotal, '30d', 'info', 'Arrival volume in the last 30 days'),
                $this->metricTile('LWBS Rate', $lwbsPct, '%', $this->bandHighBad($lwbsPct ?? 0, 3, 2), $lwbsPct === null ? 'No ED visits are recorded in the last 30 days' : 'Left-without-being-seen rate across the same window'),
                $this->metricTile('Door to Provider', $doorToProvider, 'min', $this->bandHighBad($doorToProvider ?? 0, 30, 20), $doorToProvider === null ? 'No visit in the last 30 days has a provider-seen time' : 'Median provider delay for visits with complete timestamps'),
                $this->metricTile('Block Utilization', $blockUtil, '%', $blockUtil >= 80 ? 'success' : ($blockUtil >= 70 ? 'warning' : 'critical'), $blockUtil === null ? 'No block utilization is recorded in the last 30 days' : "{$orCases} surgical cases in the 30 day review window"),
            ],
            'trends' => [
                'edArrivalsByWeek' => $this->weeklyCounts('prod.ed_visits', 'arrived_at', $start),
                'orCasesByWeek' => $this->weeklyCounts('prod.or_cases', 'surgery_date', $start),
            ],
            'improvement' => [
                'completedPdsa' => $completedPdsa,
                'activePdsa' => (int) DB::table('prod.pdsa_cycles')
                    ->whereIn('status', ['planned', 'active'])
                    ->where('is_deleted', false)
                    ->count(),
            ],
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function predictive(): array
    {
        $forecast = $this->predictionSummary();
        $live = $this->liveSummary();
        $hasForecast = $forecast['predictionCount'] > 0;
        $hasSurge = $hasForecast && $live['staffedBeds'] > 0;
        $surgeStatus = $forecast['bedNeed'] > 8 || $live['occupancyPct'] >= 92
            ? 'critical'
            : ($forecast['bedNeed'] > 0 || $live['occupancyPct'] >= 85 ? 'warning' : 'success');

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'predictive',
            'metrics' => [
                $this->metricTile('Expected Demand', $hasForecast ? $forecast['demandExpected'] : null, 'beds', $forecast['demandExpected'] >= 20 ? 'warning' : 'info', $hasForecast ? 'RTDC demand forecast for the selected service date' : self::NO_PREDICTIONS),
                $this->metricTile('Weighted Discharges', $hasForecast ? $forecast['weightedDischarges'] : null, 'pts', 'info', $hasForecast ? 'Clinician-weighted definite, probable, and possible discharges' : self::NO_PREDICTIONS),
                $this->metricTile('Bed Need', $hasForecast ? $forecast['bedNeed'] : null, 'beds', $forecast['bedNeed'] > 8 ? 'critical' : ($forecast['bedNeed'] > 0 ? 'warning' : 'success'), $hasForecast ? 'Positive values indicate demand exceeds expected capacity relief' : self::NO_PREDICTIONS),
                $this->metricTile('Surge Probability', $hasSurge ? $forecast['surgeProbability'] : null, '%', $surgeStatus, $hasSurge ? 'Rule-based score from occupancy, bed need and ED boarding; not a statistical probability' : ($hasForecast ? self::NO_CENSUS : self::NO_PREDICTIONS)),
            ],
            'forecast' => $forecast,
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function processIntelligence(): array
    {
        $start = Carbon::now()->subDays(7);
        $operationalEvents = DB::table('prod.operational_events')
            ->where('occurred_at', '>=', $start)
            ->selectRaw('type, COUNT(*) AS total')
            ->groupBy('type')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row): array => [
                'label' => (string) $row->type,
                'count' => (int) $row->total,
            ])
            ->all();
        $transportEvents = DB::table('prod.transport_events')
            ->where('occurred_at', '>=', $start)
            ->selectRaw('event_type, COUNT(*) AS total')
            ->groupBy('event_type')
            ->orderByDesc('total')
            ->limit(8)
            ->get()
            ->map(fn ($row): array => [
                'label' => (string) $row->event_type,
                'count' => (int) $row->total,
            ])
            ->all();
        $placementMedian = $this->medianMinutes(
            'SELECT percentile_cont(0.5) WITHIN GROUP (
                    ORDER BY EXTRACT(EPOCH FROM bpd.created_at - br.created_at) / 60
                ) AS med_min
             FROM prod.bed_placement_decisions bpd
             JOIN prod.bed_requests br ON br.bed_request_id = bpd.bed_request_id
             WHERE br.is_deleted = false
               AND bpd.created_at >= ?',
            [$start->toDateTimeString()]
        );
        $eventTotal = array_sum(array_column($operationalEvents, 'count')) + array_sum(array_column($transportEvents, 'count'));
        $openBarriers = $this->openBarrierCount();

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'process-intelligence',
            'metrics' => [
                $this->metricTile('Event Coverage', $eventTotal, '7d events', $eventTotal > 0 ? 'success' : 'warning', 'Canonical operational and transport events available for process mining'),
                $this->metricTile('Placement Cycle', $placementMedian, 'min', $this->bandHighBad($placementMedian ?? 0, 120, 60), $placementMedian === null ? 'No placement decisions are recorded in the last 7 days' : 'Median bed request to placement decision interval'),
                $this->metricTile('Process Variants', count($operationalEvents) + count($transportEvents), 'types', 'info', 'Distinct event types observed in the seven day event log'),
                $this->metricTile('Open Barriers', $openBarriers, 'items', $openBarriers > 0 ? 'warning' : 'success', 'Active blockers available for causal follow-up'),
            ],
            'processes' => [
                ['label' => 'Operational events', 'events' => $operationalEvents],
                ['label' => 'Transport events', 'events' => $transportEvents],
            ],
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function opportunities(): array
    {
        $live = $this->liveSummary();
        $forecast = $this->predictionSummary();
        $queue = $this->actionQueue($live, $forecast);
        $recommendationPayload = $this->recommendations->generate();
        $graphRecommendations = $recommendationPayload['recommendations'];
        $opportunities = collect($graphRecommendations)
            ->map(fn (array $recommendation): array => [
                'title' => $recommendation['title'],
                'owner' => $recommendation['actions'][0]['payload']['owner'] ?? 'Operations command team',
                'impact' => $this->recommendationImpact($recommendation['riskLevel']),
                'confidence' => $recommendation['confidence'] >= 0.85 ? 'high' : 'medium',
                'score' => $recommendation['score'],
                'route' => $recommendation['actions'][0]['payload']['route'] ?? '/analytics/opportunities',
                'recommendationUuid' => $recommendation['recommendationUuid'],
                'evidence' => $recommendation['evidence'],
                'approvalStatus' => $recommendation['actions'][0]['approvals'][0]['status'] ?? null,
            ])
            ->merge(collect($queue)
                ->map(function (array $item): array {
                    $score = match ($item['status']) {
                        'critical' => 90,
                        'warning' => 70,
                        default => 50,
                    };

                    return [
                        'title' => $item['title'],
                        'owner' => $item['owner'],
                        'impact' => $item['impact'],
                        'confidence' => 'high',
                        'score' => $score,
                        'route' => $item['route'],
                    ];
                }))
            ->sortByDesc('score')
            ->values()
            ->all();
        $criticalOpportunityCount = collect($opportunities)->where('score', '>=', 90)->count();
        $openPdsaCount = (int) DB::table('prod.pdsa_cycles')
            ->whereIn('status', ['planned', 'active'])
            ->where('is_deleted', false)
            ->count();
        $unownedBarriers = $this->unownedBarrierCount();

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'opportunities',
            'metrics' => [
                $this->metricTile('Ranked Opportunities', count($opportunities), 'items', count($opportunities) > 0 ? 'info' : 'success', 'Actionable findings with owner, impact, and routing'),
                $this->metricTile('Critical Work', $criticalOpportunityCount, 'items', $criticalOpportunityCount > 0 ? 'critical' : 'success', 'Items that should be reviewed in the next command huddle'),
                $this->metricTile('Open PDSA Cycles', $openPdsaCount, 'cycles', 'info', 'Existing improvement loops that can absorb findings'),
                $this->metricTile('Unowned Barriers', $unownedBarriers, 'items', $unownedBarriers > 0 ? 'warning' : 'success', 'Open barriers missing accountable owner assignment'),
            ],
            'opportunities' => $opportunities,
            'recommendations' => $graphRecommendations,
            'recommendationSummary' => $recommendationPayload['summary'],
            'actionQueue' => $queue,
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function workbench(): array
    {
        $simulation = $this->simulations->runCapacityWorkbench();
        $impact = $this->attribution->dashboard();
        $summary = $simulation['summary'];
        $hasCensus = $this->houseCensus->houseTotals()['staffedBeds'] > 0;

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'workbench',
            'metrics' => [
                $this->metricTile('Scenario Count', $summary['scenarioCount'], 'plans', 'info', 'Persisted deterministic scenarios calculated from live demand and capacity'),
                $this->metricTile('Current Net Forecast', $hasCensus ? $summary['currentNetBeds'] : null, 'beds', $summary['currentNetBeds'] < 0 ? 'critical' : ($summary['currentNetBeds'] <= 3 ? 'warning' : 'success'), $hasCensus ? 'Baseline before scenario intervention' : self::NO_CENSUS),
                $this->metricTile('Best Net Forecast', $hasCensus ? $summary['bestNetBeds'] : null, 'beds', $summary['bestNetBeds'] < 0 ? 'warning' : 'success', $hasCensus ? 'Highest resulting bed position among modeled options' : self::NO_CENSUS),
                $this->metricTile('Measured Interventions', $impact['summary']['totalInterventions'], 'records', $impact['summary']['totalInterventions'] > 0 ? 'success' : 'info', 'Completed actions and PDSA cycles with attribution windows'),
            ],
            'simulation' => $simulation,
            'scenarios' => $simulation['scenarios'],
            'impact' => $impact,
            'sourceMap' => $this->sourceMap(),
        ];
    }

    public function dataQuality(): array
    {
        $payload = $this->dataQualityPayload();
        $sources = $this->sourceMap();
        $agent = $this->dataQualityAgent->run($payload['checks']);

        return [
            'generatedAtIso' => now()->toIso8601String(),
            'section' => 'data-quality',
            'metrics' => [
                $this->metricTile('Checks Passing', $payload['summary']['passing'], 'checks', $payload['summary']['passing'] === $payload['summary']['total'] ? 'success' : 'warning', "{$payload['summary']['total']} total engine governance checks"),
                $this->metricTile('Warnings', $payload['summary']['warning'], 'checks', $payload['summary']['warning'] > 0 ? 'warning' : 'success', 'Checks needing review before high-stakes decisions'),
                $this->metricTile('Critical Gaps', $payload['summary']['critical'], 'checks', $payload['summary']['critical'] > 0 ? 'critical' : 'success', 'Checks that should suppress or qualify downstream use'),
                $this->metricTile('Source Domains', count($sources), 'domains', 'info', 'Live source groups included in the source map'),
            ],
            'checks' => $payload['checks'],
            'summary' => $payload['summary'],
            'agent' => $agent,
            'sourceMap' => $sources,
        ];
    }

    private function liveSummary(): array
    {
        $capacity = $this->houseCapacity();
        $pendingAdmits = (int) DB::table('prod.bed_requests')
            ->where('status', 'pending')
            ->where('is_deleted', false)
            ->count();
        $edBoarding = (int) DB::table('prod.ed_visits')
            ->where('disposition', 'admitted')
            ->whereNull('bed_assigned_at')
            ->whereNull('departed_at')
            ->where('is_deleted', false)
            ->count();
        $activeTransport = $this->activeTransportQuery()->count();
        $transportAtRisk = $this->activeTransportQuery()
            ->where(function ($query): void {
                $query->where('priority', 'stat')
                    ->orWhere('needed_at', '<', now());
            })
            ->count();
        $openBarriers = $this->openBarrierCount();
        $orToday = (int) DB::table('prod.or_cases')
            ->whereDate('surgery_date', FacilityTime::today())
            ->where('is_deleted', false)
            ->count();
        $netBeds = $capacity['available'] - $pendingAdmits;
        $strainScore = min(100, max(0,
            (int) round(($capacity['occupancyPct'] * 0.55)
                + (min(20, $edBoarding) * 1.5)
                + (min(30, $pendingAdmits) * 0.9)
                + (min(20, $transportAtRisk) * 0.8)
                + (min(20, $openBarriers) * 0.7))
        ));

        return [
            'staffedBeds' => $capacity['staffedBeds'],
            'occupied' => $capacity['occupied'],
            'available' => $capacity['available'],
            'blocked' => $capacity['blocked'],
            'occupancyPct' => $capacity['occupancyPct'],
            'latestCensusAtIso' => $capacity['latestCensusAtIso'],
            'pendingAdmits' => $pendingAdmits,
            'edBoarding' => $edBoarding,
            'netBeds' => $netBeds,
            'activeTransport' => (int) $activeTransport,
            'transportAtRisk' => (int) $transportAtRisk,
            'openBarriers' => $openBarriers,
            'orToday' => $orToday,
            'strainScore' => $strainScore,
            'units' => $capacity['units'],
        ];
    }

    private function predictionSummary(): array
    {
        $today = FacilityTime::today();
        $row = DB::table('prod.rtdc_predictions')
            ->whereDate('service_date', $today)
            ->where('is_deleted', false)
            // The home virtual ward is reported separately, not as physical bed need.
            ->whereNotIn('unit_id', DB::table('prod.units')->where('type', 'virtual_home')->select('unit_id'))
            ->selectRaw(
                'COALESCE(SUM(discharges_weighted), 0) AS weighted_discharges,
                 COALESCE(SUM(demand_expected), 0) AS demand_expected,
                 COALESCE(SUM(bed_need), 0) AS bed_need,
                 COALESCE(SUM(demand_ed), 0) AS demand_ed,
                 COALESCE(SUM(demand_or), 0) AS demand_or,
                 COALESCE(SUM(demand_transfer), 0) AS demand_transfer,
                 COALESCE(SUM(demand_direct), 0) AS demand_direct,
                 COUNT(*) AS prediction_count'
            )
            ->first();
        $capacity = $this->houseCapacity();
        $weightedDischarges = round((float) ($row->weighted_discharges ?? 0), 1);
        $demandExpected = (int) ($row->demand_expected ?? 0);
        $bedNeed = (int) ($row->bed_need ?? 0);
        $livePressure = min(60, (int) round($capacity['occupancyPct'] * 0.45));
        $needPressure = min(30, max(0, $bedNeed) * 3);
        $boardingPressure = min(10, (int) DB::table('prod.ed_visits')
            ->where('disposition', 'admitted')
            ->whereNull('bed_assigned_at')
            ->whereNull('departed_at')
            ->where('is_deleted', false)
            ->count());
        $surgeProbability = min(95, $livePressure + $needPressure + $boardingPressure);

        return [
            'serviceDate' => $today,
            'predictionCount' => (int) ($row->prediction_count ?? 0),
            'weightedDischarges' => $weightedDischarges,
            'demandExpected' => $demandExpected,
            'demandSources' => [
                'ed' => (int) ($row->demand_ed ?? 0),
                'or' => (int) ($row->demand_or ?? 0),
                'transfer' => (int) ($row->demand_transfer ?? 0),
                'direct' => (int) ($row->demand_direct ?? 0),
            ],
            'bedNeed' => $bedNeed,
            'netBedForecast' => (int) round($capacity['available'] + $weightedDischarges - $demandExpected),
            'surgeProbability' => $surgeProbability,
        ];
    }

    private function houseCapacity(): array
    {
        // P5: rows come from the ONE house-census read (incl. the bed-board
        // fallback CommandCenterDataService always had) — the exec brief can
        // no longer read 0% while the cockpit says 86% on a fresh dataset.
        $rows = $this->houseCensus->latestPerUnit();
        $totals = $this->houseCensus->houseTotals();
        $latest = collect($rows)
            ->pluck('captured_at')
            ->filter()
            ->map(fn ($at): Carbon => Carbon::parse($at))
            ->sortDesc()
            ->first();
        $units = array_values(array_map(function ($row): array {
            $staffed = (int) $row->staffed_beds;
            $occupied = (int) $row->occupied;
            $occupancyPct = $staffed > 0 ? (int) round($occupied / $staffed * 100) : 0;

            return [
                'unitId' => (int) $row->unit_id,
                'name' => (string) $row->unit_name,
                'type' => (string) $row->unit_type,
                'staffedBeds' => $staffed,
                'occupied' => $occupied,
                'available' => (int) $row->available,
                'blocked' => (int) $row->blocked,
                'occupancyPct' => $occupancyPct,
                'status' => $this->bandHighBad($occupancyPct, 92, 85),
            ];
        }, $rows));

        return [
            'staffedBeds' => $totals['staffedBeds'],
            'occupied' => $totals['occupied'],
            'available' => $totals['available'],
            'blocked' => $totals['blocked'],
            'occupancyPct' => $totals['occupancyPct'],
            'latestCensusAtIso' => $latest?->toIso8601String(),
            'units' => $units,
        ];
    }

    private function actionQueue(?array $live = null, ?array $forecast = null): array
    {
        $live ??= $this->liveSummary();
        $forecast ??= $this->predictionSummary();
        $queue = [];

        if ($live['edBoarding'] > 0) {
            $queue[] = [
                'title' => "{$live['edBoarding']} admitted ED patients awaiting bed",
                'owner' => 'Capacity huddle',
                'impact' => $live['edBoarding'] >= 6 ? 'High' : 'Medium',
                'status' => $live['edBoarding'] >= 6 ? 'critical' : 'warning',
                'route' => '/dashboard/emergency',
            ];
        }
        if ($forecast['bedNeed'] > 0) {
            $queue[] = [
                'title' => "{$forecast['bedNeed']} bed forecast gap by RTDC",
                'owner' => 'RTDC command team',
                'impact' => $forecast['bedNeed'] > 8 ? 'High' : 'Medium',
                'status' => $forecast['bedNeed'] > 8 ? 'critical' : 'warning',
                'route' => '/rtdc/global-huddle',
            ];
        }
        if ($live['pendingAdmits'] > 0) {
            $queue[] = [
                'title' => "{$live['pendingAdmits']} pending bed requests",
                'owner' => 'Bed placement',
                'impact' => $live['pendingAdmits'] > 10 ? 'High' : 'Medium',
                'status' => $live['pendingAdmits'] > 10 ? 'critical' : 'warning',
                'route' => '/rtdc/bed-placement',
            ];
        }
        if ($live['transportAtRisk'] > 0) {
            $queue[] = [
                'title' => "{$live['transportAtRisk']} transport requests at SLA risk",
                'owner' => 'Transport dispatch',
                'impact' => 'Medium',
                'status' => 'warning',
                'route' => '/transport/dispatch',
            ];
        }
        if ($live['openBarriers'] > 0) {
            $queue[] = [
                'title' => "{$live['openBarriers']} open patient-flow barriers",
                'owner' => 'Unit huddles',
                'impact' => 'Medium',
                'status' => 'warning',
                'route' => '/rtdc/unit-huddle',
            ];
        }
        if ($live['orToday'] > 0) {
            $queue[] = [
                'title' => "{$live['orToday']} OR cases feeding today's demand",
                'owner' => 'Perioperative operations',
                'impact' => 'Medium',
                'status' => 'info',
                'route' => '/analytics/or-utilization',
            ];
        }

        return array_slice($queue, 0, 6);
    }

    private function dataQualityPayload(): array
    {
        $latestCensus = $this->latestTimestamp('prod.census_snapshots', 'captured_at');
        $predictionCount = $this->todayCount('prod.rtdc_predictions', 'service_date');
        $edTotal = (int) DB::table('prod.ed_visits')
            ->where('arrived_at', '>=', Carbon::now()->subHours(24))
            ->where('is_deleted', false)
            ->count();
        $edWithProvider = (int) DB::table('prod.ed_visits')
            ->where('arrived_at', '>=', Carbon::now()->subHours(24))
            ->where('is_deleted', false)
            ->whereNotNull('provider_seen_at')
            ->count();
        $edCompleteness = $edTotal > 0 ? (int) round($edWithProvider / $edTotal * 100) : null;
        $activeTransport = $this->activeTransportQuery()->count();
        $transportWithNeed = $this->activeTransportQuery()->whereNotNull('needed_at')->count();
        $transportCompleteness = $activeTransport > 0 ? (int) round($transportWithNeed / $activeTransport * 100) : null;
        $latestBlock = $this->latestTimestamp('prod.block_utilization', 'date');
        $activePdsa = (int) DB::table('prod.pdsa_cycles')
            ->whereIn('status', ['planned', 'active'])
            ->where('is_deleted', false)
            ->count();
        $ownedPdsa = (int) DB::table('prod.pdsa_cycles')
            ->whereIn('status', ['planned', 'active'])
            ->whereNotNull('owner')
            ->where('owner', '<>', '')
            ->where('is_deleted', false)
            ->count();
        $pdsaOwnership = $activePdsa > 0 ? (int) round($ownedPdsa / $activePdsa * 100) : null;
        $latestEvent = $this->latestTimestamp('prod.operational_events', 'occurred_at');

        $checks = [
            $this->qualityCheck('Census freshness', $this->freshnessStatus($latestCensus, 120, 360), $this->freshnessLabel($latestCensus), 'prod.census_snapshots captured_at', 'capacity_census'),
            $this->qualityCheck('RTDC prediction presence', $predictionCount > 0 ? 'success' : 'warning', "{$predictionCount} predictions today", 'prod.rtdc_predictions service_date', 'rtdc_predictions'),
            $this->qualityCheck('ED timestamp completeness', $this->measuredCompletenessStatus($edCompleteness), $edCompleteness === null ? 'No ED visits in the last 24 hours to check' : "{$edCompleteness}% provider-seen coverage", 'prod.ed_visits provider_seen_at', 'ed_flow'),
            $this->qualityCheck('Transport target completeness', $this->measuredCompletenessStatus($transportCompleteness), $transportCompleteness === null ? 'No active transport requests to check' : "{$transportCompleteness}% active requests have needed_at", 'prod.transport_requests needed_at', 'transport_operations'),
            $this->qualityCheck('OR utilization recency', $this->freshnessStatus($latestBlock, 60 * 24 * 30, 60 * 24 * 60), $this->freshnessLabel($latestBlock), 'prod.block_utilization date', 'surgical_throughput'),
            $this->qualityCheck('PDSA ownership', $this->measuredCompletenessStatus($pdsaOwnership), $pdsaOwnership === null ? 'No planned or active cycles to check' : "{$pdsaOwnership}% active cycles have owners", 'prod.pdsa_cycles owner', 'improvement_work'),
            $this->qualityCheck('Event spine freshness', $this->freshnessStatus($latestEvent, 60 * 24, 60 * 24 * 7), $this->freshnessLabel($latestEvent), 'prod.operational_events occurred_at', 'process_events'),
        ];
        $summary = [
            'total' => count($checks),
            'passing' => collect($checks)->where('status', 'success')->count(),
            'warning' => collect($checks)->where('status', 'warning')->count(),
            'critical' => collect($checks)->where('status', 'critical')->count(),
        ];

        $this->lineage->recordDataQualityFindings($checks);

        return [
            'summary' => $summary,
            'checks' => $checks,
        ];
    }

    private function sourceMap(): array
    {
        return collect(array_keys($this->lineage->sourceCatalog()))
            ->map(fn (string $sourceKey): array => $this->lineage->freshnessForSource($sourceKey))
            ->values()
            ->all();
    }

    /** A null value means nothing was measured, which has no good or bad status. */
    private function metricTile(string $label, int|float|string|null $value, string $unit, string $status, string $detail): array
    {
        $metric = $this->lineage->enrichMetric([
            'label' => $label,
            'value' => match (true) {
                $value === null => null,
                is_float($value) => rtrim(rtrim(number_format($value, 1), '0'), '.'),
                default => (string) $value,
            },
            'unit' => $unit,
            'status' => $value === null ? 'neutral' : $status,
            'detail' => $detail,
        ]);

        // Zero from a source with no records is unknown, so it cannot be a pass.
        return $metric['status'] === 'success' && ($metric['sourceTrust']['missingSourceCount'] ?? 0) > 0
            ? ['status' => 'neutral'] + $metric
            : $metric;
    }

    private function recommendationImpact(string $riskLevel): string
    {
        return match ($riskLevel) {
            'critical', 'high' => 'High',
            'medium' => 'Medium',
            default => 'Low',
        };
    }

    private function qualityCheck(string $label, string $status, string $detail, string $lineage, ?string $sourceKey = null): array
    {
        return [
            'key' => Str::snake($label),
            'label' => $label,
            'status' => $status,
            'detail' => $detail,
            'lineage' => $lineage,
            'sourceKey' => $sourceKey,
        ];
    }

    private function activeTransportQuery()
    {
        return DB::table('prod.transport_requests')
            ->where('is_deleted', false)
            ->whereIn('status', TransportOperationsService::ACTIVE_STATUSES);
    }

    private function openBarrierCount(): int
    {
        return (int) DB::table('prod.barriers')
            ->where('status', 'open')
            ->where('is_deleted', false)
            ->count();
    }

    private function unownedBarrierCount(): int
    {
        return (int) DB::table('prod.barriers')
            ->where('status', 'open')
            ->where(function ($query): void {
                $query->whereNull('owner')
                    ->orWhere('owner', '');
            })
            ->where('is_deleted', false)
            ->count();
    }

    private function latestTimestamp(string $table, string $column): ?Carbon
    {
        $value = DB::table($table)->max($column);

        return $value ? Carbon::parse($value) : null;
    }

    private function todayCount(string $table, string $dateColumn): int
    {
        return (int) DB::table($table)
            ->whereDate($dateColumn, FacilityTime::today())
            ->where('is_deleted', false)
            ->count();
    }

    private function freshnessLabel(?Carbon $timestamp): string
    {
        if ($timestamp === null) {
            return 'no records';
        }

        $seconds = max(0, (int) round($timestamp->diffInSeconds(now())));
        if ($seconds < 90 * 60) {
            return DurationFormatter::seconds($seconds).' ago';
        }
        if ($seconds < 60 * 60 * 48) {
            return DurationFormatter::seconds($seconds).' ago';
        }

        return $timestamp->toDateString();
    }

    private function freshnessStatus(?Carbon $timestamp, int $successMinutes, int $warningMinutes): string
    {
        if ($timestamp === null) {
            return 'critical';
        }

        $minutes = $timestamp->diffInMinutes(now());
        if ($minutes <= $successMinutes) {
            return 'success';
        }
        if ($minutes <= $warningMinutes) {
            return 'warning';
        }

        return 'critical';
    }

    // P5: threshold→status resolution delegates to the ONE StatusEngine —
    // the second copy of the band logic is retired. canon() maps onto the
    // exact legacy strings ('critical'/'warning'/'success'), so a tile that
    // is crit at A0 is crit in its A3 trend by construction.

    /** Nothing to check is not a pass; it warns, as a source with no records does. */
    private function measuredCompletenessStatus(?int $pct): string
    {
        return $pct === null ? 'warning' : $this->completenessStatus($pct);
    }

    private function completenessStatus(int $pct): string
    {
        return $this->statusEngine->lowBad($pct, 90, 75)->canon();
    }

    private function bandHighBad(float|int $value, float|int $critical, float|int $warning): string
    {
        return $this->statusEngine->highBad($value, $critical, $warning)->canon();
    }

    private function medianMinutes(string $sql, array $bindings): ?int
    {
        $median = DB::selectOne($sql, $bindings)?->med_min;

        return $median === null ? null : (int) round((float) $median);
    }

    private function weeklyCounts(string $table, string $dateColumn, Carbon $start): array
    {
        return DB::table($table)
            ->where($dateColumn, '>=', $start)
            ->where('is_deleted', false)
            ->selectRaw("DATE_TRUNC('week', {$dateColumn})::date AS period, COUNT(*) AS total")
            ->groupByRaw("DATE_TRUNC('week', {$dateColumn})::date")
            ->orderBy('period')
            ->get()
            ->map(fn ($row): array => [
                'period' => (string) $row->period,
                'total' => (int) $row->total,
            ])
            ->all();
    }
}
