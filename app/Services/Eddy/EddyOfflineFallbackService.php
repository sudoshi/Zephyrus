<?php

namespace App\Services\Eddy;

use App\Models\User;

/**
 * Deterministic Offline Operations Core (adapted from Medgnosis Abby 2.0).
 *
 * Guarantees Eddy still produces truthful, live-grounded operational briefings,
 * freshness audits, barrier summaries, and copyable SBAR/huddle draft cards when
 * Ollama or cloud providers are unavailable or time out.
 */
class EddyOfflineFallbackService
{
    /**
     * @param  array<string, mixed>  $liveContext
     * @param  array<string, mixed>  $pageData
     * @return array<string, mixed>
     */
    public function respond(
        User $user,
        string $surface,
        string $message,
        array $liveContext,
        array $pageData = [],
        string $fallbackReason = 'eddy_unavailable',
    ): array {
        $lower = strtolower(trim($message));
        $sources = is_array($liveContext['sources'] ?? null) ? $liveContext['sources'] : [];
        $cap = is_array($liveContext['capacity'] ?? null) ? $liveContext['capacity'] : [];
        $freshness = is_array($liveContext['source_freshness'] ?? null) ? $liveContext['source_freshness'] : [];
        $findings = is_array($liveContext['findings'] ?? null) ? $liveContext['findings'] : [];
        $gov = is_array($liveContext['governance'] ?? null) ? $liveContext['governance'] : [];
        $intHealth = is_array($liveContext['integration_source_health'] ?? null) ? $liveContext['integration_source_health'] : [];

        $drafts = [];
        $followUps = $this->defaultFollowUps($surface);

        if (preg_match('/^\/?(?:freshness|health|sources|feeds)\b/', $lower) === 1
            || str_contains($lower, 'feed freshness')
            || str_contains($lower, 'source health')) {
            $reply = $this->freshnessReport($freshness, $intHealth, $pageData);
            $followUps = ['Give me a shift brief', 'List active barriers', 'Draft ops status report'];
        } elseif (preg_match('/^\/?draft\b/', $lower) === 1 || str_contains($lower, 'handoff') || str_contains($lower, 'huddle brief') || str_contains($lower, 'escalation memo')) {
            $draft = $this->buildDraft($lower, $surface, $cap, $findings, $gov, $freshness);
            $drafts[] = $draft;
            $reply = "Prepared a deterministic **{$draft['label']}** draft grounded in current live operational telemetry. Review and copy it from the card below.";
            $followUps = ['Check feed freshness', 'Summarize capacity pressure', 'Draft huddle brief'];
        } elseif (preg_match('/^\/?barriers?\b/', $lower) === 1 || str_contains($lower, 'barrier') || str_contains($lower, 'blocker')) {
            $reply = $this->barriersReport($surface, $findings, $liveContext);
            $followUps = ['Give me a shift brief', 'Draft huddle brief', 'Check feed freshness'];
        } else {
            $reply = $this->shiftBrief($surface, $cap, $freshness, $findings, $gov, $pageData);
        }

        return [
            'reply' => $reply,
            'clean_reply' => $reply,
            'provider' => 'offline',
            'transport' => 'deterministic_ops_core',
            'model' => 'zephyrus-ops-core',
            'surface' => $surface,
            'route_reason' => 'offline_fallback',
            'fallback_reason' => $fallbackReason,
            'tokens_in' => 0,
            'tokens_out' => 0,
            'cost_usd' => 0.0,
            'sanitizer_redaction_count' => 0,
            'status' => 'success',
            'proposed_action' => null,
            'sources' => $sources,
            'drafts' => $drafts,
            'follow_ups' => $followUps,
        ];
    }

    /**
     * @param  array<string, mixed>  $cap
     * @param  array<string, mixed>  $freshness
     * @param  array<int, array<string, mixed>>  $findings
     * @param  array<string, mixed>  $gov
     * @param  array<string, mixed>  $pageData
     */
    private function shiftBrief(
        string $surface,
        array $cap,
        array $freshness,
        array $findings,
        array $gov,
        array $pageData,
    ): string {
        $lines = ['### Live Operational Brief (Deterministic Ops Core)'];

        $lag = $freshness['census_lag_minutes'] ?? null;
        if (($freshness['status'] ?? null) === 'warning' || $lag === null || (is_numeric($lag) && (int) $lag > 60)) {
            $lagText = $lag === null ? 'no timestamped census recorded' : "{$lag} min old";
            $lines[] = "> **Data Trust Caution:** Census snapshot is {$lagText}. Confirm feed freshness before approving interventions.";
        }

        if (($pageData['dataSource'] ?? $pageData['source'] ?? null) === 'simulated' || ($pageData['demoMode'] ?? false) === true) {
            $lines[] = '> **Screen Note:** Active view includes simulated/demo operational fields.';
        }

        $lines[] = '';
        $lines[] = '| Metric | Current |';
        $lines[] = '| --- | --- |';
        $lines[] = '| Available / Occupied / Blocked Beds | '.$this->val($cap['available_beds'] ?? null).' / '.$this->val($cap['occupied_beds'] ?? null).' / '.$this->val($cap['blocked_beds'] ?? null).' |';
        $lines[] = '| Net Beds (after Pending Admits) | '.$this->val($cap['net_beds'] ?? null).' ('.$this->val($cap['pending_admits'] ?? null).' pending) |';
        $lines[] = '| ED Boarders | '.$this->val($cap['ed_boarders'] ?? null).' |';
        $lines[] = '| Transports at SLA Risk | '.$this->val($cap['transport_at_risk'] ?? null).' |';
        $lines[] = '| Capacity Risk Score | '.$this->val($cap['risk_score'] ?? null).'/100 |';

        if ($gov !== []) {
            $lines[] = '';
            $lines[] = '**Governance Queue:** '
                .(int) ($gov['pending_approvals'] ?? 0).' pending approvals · '
                .(int) ($gov['draft_actions'] ?? 0).' draft actions · '
                .(int) ($gov['open_recommendations'] ?? 0).' open recommendations.';
        }

        $notable = array_values(array_filter(
            $findings,
            static fn (array $f): bool => in_array((string) ($f['status'] ?? ''), ['critical', 'warning'], true),
        ));
        if ($notable !== []) {
            $lines[] = '';
            $lines[] = '**Priority Findings:**';
            foreach (array_slice($notable, 0, 4) as $finding) {
                $status = strtoupper((string) ($finding['status'] ?? 'INFO'));
                $lines[] = "- **[{$status}]** ".(string) ($finding['detail'] ?? '');
            }
        }

        $lines[] = '';
        $lines[] = '*Live model service is currently offline; answered directly from Zephyrus operational telemetry (`'.$surface.'`).*';

        return implode("\n", $lines);
    }

    /**
     * @param  array<string, mixed>  $freshness
     * @param  array<string, mixed>  $intHealth
     * @param  array<string, mixed>  $pageData
     */
    private function freshnessReport(array $freshness, array $intHealth, array $pageData): string
    {
        $lag = $freshness['census_lag_minutes'] ?? null;
        $lines = [
            '### Feed Freshness & Integration Health',
            '- **Census Feed:** '.($lag === null ? 'No timestamped observations' : "{$lag} min lag").' (status: `'.(string) ($freshness['status'] ?? 'unknown').'`)',
            '- **Integration Overall:** `'.(string) ($intHealth['overall_status'] ?? 'unknown').'` · Live sources: '.$this->val($intHealth['live_source_count'] ?? null).' · Synthetic: '.$this->val($intHealth['synthetic_source_count'] ?? null),
        ];

        $sources = is_array($intHealth['sources'] ?? null) ? $intHealth['sources'] : [];
        if ($sources !== []) {
            $lines[] = '';
            $lines[] = '| Source | Mode | Status | Stale |';
            $lines[] = '| --- | --- | --- | --- |';
            foreach (array_slice($sources, 0, 8) as $src) {
                $lines[] = '| '.(string) ($src['source_key'] ?? 'unknown').' | '.(string) ($src['mode'] ?? '—').' | '.(string) ($src['status'] ?? '—').' | '.(($src['stale'] ?? false) ? 'Yes' : 'No').' |';
            }
        }

        if (($pageData['simulatedFields'] ?? []) !== []) {
            $lines[] = '';
            $lines[] = '**Simulated Screen Fields:** '.implode(', ', (array) $pageData['simulatedFields']);
        }

        return implode("\n", $lines);
    }

    /**
     * @param  array<int, array<string, mixed>>  $findings
     * @param  array<string, mixed>  $liveContext
     */
    private function barriersReport(string $surface, array $findings, array $liveContext): string
    {
        $detail = is_array($liveContext['surface_detail'] ?? null) ? $liveContext['surface_detail'] : [];
        $lines = ["### Active Operational Pressure & Barriers (`{$surface}`)"];

        if (isset($detail['open_barriers'])) {
            $lines[] = '- **Recorded Open Barriers:** '.(int) $detail['open_barriers'];
        }

        if ($findings === []) {
            $lines[] = '- No active capacity findings reported in the current snapshot.';
        } else {
            foreach (array_slice($findings, 0, 6) as $f) {
                $lines[] = '- **['.strtoupper((string) ($f['status'] ?? 'INFO')).']** '.(string) ($f['detail'] ?? '');
            }
        }

        return implode("\n", $lines);
    }

    /**
     * @param  array<string, mixed>  $cap
     * @param  array<int, array<string, mixed>>  $findings
     * @param  array<string, mixed>  $gov
     * @param  array<string, mixed>  $freshness
     * @return array{kind:string, label:string, subject:string, body:string}
     */
    private function buildDraft(
        string $lower,
        string $surface,
        array $cap,
        array $findings,
        array $gov,
        array $freshness,
    ): array {
        $kind = match (true) {
            str_contains($lower, 'huddle') => 'huddle_brief',
            str_contains($lower, 'escalation') || str_contains($lower, 'surge') => 'escalation_memo',
            str_contains($lower, 'pdsa') => 'pdsa_charter',
            str_contains($lower, 'ops status') || str_contains($lower, 'executive') => 'ops_status_report',
            default => 'shift_handoff',
        };

        $labels = [
            'shift_handoff' => 'Shift Handoff (SBAR)',
            'huddle_brief' => 'Huddle Brief',
            'escalation_memo' => 'Escalation Memo',
            'pdsa_charter' => 'PDSA Draft Charter',
            'ops_status_report' => 'Ops Status Report',
        ];

        $lag = $freshness['census_lag_minutes'] ?? null;
        $findingLines = array_map(
            static fn (array $f): string => '- ['.strtoupper((string) ($f['status'] ?? 'INFO')).'] '.(string) ($f['detail'] ?? ''),
            array_slice($findings, 0, 4),
        );

        $body = implode("\n", array_filter([
            strtoupper($labels[$kind]).' — SURFACE: '.strtoupper($surface),
            'Generated: '.now()->toIso8601String().' (Census lag: '.($lag === null ? 'unrecorded' : "{$lag} min").')',
            '',
            'SITUATION:',
            '- Available beds: '.$this->val($cap['available_beds'] ?? null).' | Occupied: '.$this->val($cap['occupied_beds'] ?? null).' | Blocked: '.$this->val($cap['blocked_beds'] ?? null),
            '- Net beds after pending admits: '.$this->val($cap['net_beds'] ?? null).' ('.$this->val($cap['pending_admits'] ?? null).' pending)',
            '- ED boarders: '.$this->val($cap['ed_boarders'] ?? null).' | Transports at SLA risk: '.$this->val($cap['transport_at_risk'] ?? null).' | Risk score: '.$this->val($cap['risk_score'] ?? null).'/100',
            $gov !== [] ? '- Governance queue: '.(int) ($gov['pending_approvals'] ?? 0).' pending approvals, '.(int) ($gov['draft_actions'] ?? 0).' draft actions' : null,
            '',
            'KEY SIGNALS:',
            ...($findingLines !== [] ? $findingLines : ['- No elevated pressure findings recorded.']),
            '',
            'RECOMMENDED NEXT CHECKS:',
            '- Verify live feed freshness and unit-level discharge readiness before executing T2/T3 actions.',
        ], static fn (?string $line): bool => $line !== null));

        return [
            'kind' => $kind,
            'label' => $labels[$kind],
            'subject' => "{$labels[$kind]} — ".strtoupper($surface),
            'body' => $body,
        ];
    }

    /** @return array<int, string> */
    private function defaultFollowUps(string $surface): array
    {
        return match ($surface) {
            'ed' => ['Check feed freshness', 'Draft escalation memo', 'Summarize active barriers'],
            'rtdc' => ['Summarize active barriers', 'Draft huddle brief', 'Check feed freshness'],
            'command_center' => ['Draft ops status report', 'Check feed freshness', 'Draft shift handoff'],
            default => ['Check feed freshness', 'Draft shift handoff', 'Summarize active barriers'],
        };
    }

    private function val(mixed $v): string
    {
        return $v === null ? 'Not recorded' : (string) $v;
    }
}
