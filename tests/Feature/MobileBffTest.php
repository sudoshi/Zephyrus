<?php

namespace Tests\Feature;

use App\Models\BedRequest;
use App\Models\Eddy\EddyConversation;
use App\Models\Encounter;
use App\Models\Evs\EvsRequest;
use App\Models\Ops\Approval;
use App\Models\Ops\OperationalAction;
use App\Models\Ops\Recommendation;
use App\Models\Patient\PatientEncounterAccessGrant;
use App\Models\Patient\PatientMessageThread;
use App\Models\Patient\PatientNotificationOutbox;
use App\Models\Patient\PatientPrincipal;
use App\Models\PatientCommunication\PoolMembership;
use App\Models\PatientCommunication\ResponsibilityPool;
use App\Models\PatientCommunication\ThreadWorkItem;
use App\Models\PdsaCycle;
use App\Models\Staffing\StaffingRequest;
use App\Models\Transport\TransportRequest;
use App\Models\Unit;
use App\Models\User;
use App\Services\Auth\MobileTokenSessionService;
use App\Services\CommandCenterDataService;
use App\Services\Mobile\MobilePatientContextService;
use App\Services\Mobile\OperationalActivityLedger;
use App\Services\Patient\PatientHmac;
use Database\Seeders\RtdcSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Symfony\Component\Yaml\Yaml;
use Tests\TestCase;

/**
 * Conformance tests for the Hummingbird mobile BFF (/api/mobile/v1/*): every read endpoint is
 * auth-gated (Sanctum + `mobile:read`) and returns the uniform envelope. The endpoints are
 * defensive (they return the envelope even against a sparse DB), so this stays fast without the
 * full demo seed while still exercising routing, middleware, and the controllers' shape.
 */
class MobileBffTest extends TestCase
{
    use RefreshDatabase;

    /** Operational writes that must be blocked unless the token has mobile:act. */
    private const MOBILE_ACT_ENDPOINTS = [
        ['POST', '/api/mobile/v1/activity/00000000-0000-0000-0000-000000000000/ack', []],
        ['POST', '/api/mobile/v1/rtdc/bed-requests/1/decision', ['action' => 'rejected']],
        ['POST', '/api/mobile/v1/rtdc/barriers/1/resolve', []],
        ['POST', '/api/mobile/v1/transport/requests/1/status', ['status' => 'assigned']],
        ['POST', '/api/mobile/v1/transport/requests/1/handoff', ['handoff_to' => '3 West']],
        ['POST', '/api/mobile/v1/evs/requests/1/status', ['status' => 'assigned']],
        ['POST', '/api/mobile/v1/ops/approvals/00000000-0000-0000-0000-000000000000/decision', ['decision' => 'approved']],
        ['POST', '/api/mobile/v1/staffing/requests/1/fill', ['staff_member_id' => 1, 'assigned_source' => 'float_pool']],
        ['POST', '/api/mobile/v1/eddy/approvals/00000000-0000-0000-0000-000000000000/decision', ['decision' => 'approved']],
    ];

    private const MOBILE_ROUTE_PREFIX = 'api/mobile/v1';

    private const OPENAPI_CONTRACT = 'docs/hummingbird/api-contract/hummingbird-bff.v1.yaml';

    public function test_read_endpoints_require_authentication(): void
    {
        foreach ($this->openApiMobileReadPaths() as $path) {
            $this->getJson('/api/mobile/v1'.$this->authGateSamplePath($path))
                ->assertUnauthorized(); // 401 — no bearer token
        }
    }

    public function test_laravel_mobile_routes_match_the_openapi_contract_inventory(): void
    {
        $laravel = $this->laravelMobileRouteInventory();
        $openapi = $this->openApiMobileRouteInventory();

        $this->assertSame(
            $laravel,
            $openapi,
            "The /api/mobile/v1 route inventory drifted from the OpenAPI contract.\n".
            'Laravel only: '.json_encode(array_values(array_diff($laravel, $openapi)))."\n".
            'OpenAPI only: '.json_encode(array_values(array_diff($openapi, $laravel))),
        );
    }

    public function test_a_token_without_mobile_read_ability_is_rejected(): void
    {
        Sanctum::actingAs($this->user(), ['password:change']); // the scoped must-change token

        $this->getJson('/api/mobile/v1/rtdc/census')->assertForbidden(); // 403 — missing mobile:read
        $this->postJson('/api/mobile/v1/rtdc/barriers/1/resolve')->assertForbidden();
    }

    public function test_me_exposes_effective_roles_and_server_derived_patient_communication_capabilities(): void
    {
        $eligible = User::factory()->create([
            'role' => 'charge_nurse',
            'is_active' => true,
        ]);
        Sanctum::actingAs($eligible, ['mobile:read', 'mobile:act']);

        $this->getJson('/api/mobile/v1/me')
            ->assertOk()
            ->assertJsonPath('data.roles', ['charge_nurse'])
            ->assertJsonPath('data.can.view_patient_communications', true)
            ->assertJsonPath('data.can.respond_patient_communications', true);

        $ineligible = User::factory()->create([
            'role' => 'transport',
            'is_active' => true,
        ]);
        Sanctum::actingAs($ineligible, ['mobile:read', 'mobile:act']);

        $this->getJson('/api/mobile/v1/me')
            ->assertOk()
            ->assertJsonPath('data.roles', ['transport'])
            ->assertJsonPath('data.can.view_patient_communications', false)
            ->assertJsonPath('data.can.respond_patient_communications', false);
    }

    public function test_read_endpoints_return_the_uniform_envelope(): void
    {
        $user = $this->user();
        $this->seed(RtdcSeeder::class); // units + beds spine, so census/house/command have context
        $pair = app(MobileTokenSessionService::class)->issueNewFamily($user);
        $this->withToken((string) $pair['access_token']);

        $endpoints = $this->documentedReadEnvelopeEndpoints($user);
        ksort($endpoints);

        $this->assertSame(
            $this->openApiMobileReadPaths(),
            array_keys($endpoints),
            'Every documented mobile GET route must have an envelope fixture in MobileBffTest.',
        );

        foreach ($endpoints as $contractPath => $url) {
            $response = $this->getJson($url)
                ->assertOk()
                ->assertJsonStructure([
                    'data',
                    'meta' => ['as_of', 'stale', 'version'],
                    'links',
                ]);

            $this->assertIsArray($response->json('links'), "{$contractPath} must expose a links object.");
            if (! in_array($contractPath, $this->readEndpointsWithoutWebHandoff(), true)) {
                $this->assertIsString($response->json('links.web'), "{$contractPath} must expose links.web for web handoff.");
                $this->assertNotSame('', $response->json('links.web'), "{$contractPath} must expose a non-empty links.web.");
            }
        }
    }

    public function test_mobile_error_statuses_are_covered_by_current_routes(): void
    {
        $this->getJson('/api/mobile/v1/rtdc/census')->assertUnauthorized();

        $user = $this->user();
        Sanctum::actingAs($user, ['password:change']);
        $this->getJson('/api/mobile/v1/rtdc/census')->assertForbidden();

        Sanctum::actingAs($user, ['mobile:read']);
        $this->getJson('/api/mobile/v1/rtdc/bed-requests/999999/recommendations')->assertNotFound();

        Sanctum::actingAs($user, ['mobile:read', 'mobile:act']);
        $bedRequest = BedRequest::create([
            'patient_ref' => 'SECRET-MRN-BFF-ERRORS',
            'source' => 'ed',
            'service' => 'Medicine',
            'acuity_tier' => 1,
            'status' => 'pending',
        ]);

        $this->seed(RtdcSeeder::class);
        $unavailableBedId = DB::table('prod.beds')->value('bed_id');
        DB::table('prod.beds')
            ->where('bed_id', $unavailableBedId)
            ->update(['status' => 'occupied']);

        $this->withHeader('X-Hummingbird-Role', 'bed_manager');
        $this->postJson("/api/mobile/v1/rtdc/bed-requests/{$bedRequest->bed_request_id}/decision", [
            'action' => 'accepted',
            'chosen_bed_id' => $unavailableBedId,
        ])
            ->assertStatus(409)
            ->assertJsonStructure([
                'data' => ['error'],
                'meta' => ['as_of', 'stale', 'version'],
                'links',
            ]);

        $this->postJson("/api/mobile/v1/rtdc/bed-requests/{$bedRequest->bed_request_id}/decision", [
            'action' => 'invalid-action',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['action']);
    }

    public function test_mobile_act_is_required_for_writes(): void
    {
        Sanctum::actingAs($this->user(), ['mobile:read']); // read-only token

        foreach (self::MOBILE_ACT_ENDPOINTS as [$method, $path, $body]) {
            $this->json($method, $path, $body)->assertForbidden();
        }
    }

    public function test_high_value_mobile_reads_return_seeded_shapes(): void
    {
        Carbon::setTestNow('2026-07-09T16:00:00Z');

        try {
            $user = $this->user();
            $this->seed(RtdcSeeder::class);
            Sanctum::actingAs($user, ['mobile:read']);

            $fixtures = $this->seedHighValueReadFixtures($user);

            $this->getJson('/api/mobile/v1/transport/queue?persona=transport')
                ->assertOk()
                ->assertJsonPath('data.jobs.0.id', $fixtures['transport']->transport_request_id)
                ->assertJsonPath('data.jobs.0.sla.label', '10 min 0 sec remaining')
                ->assertJsonStructure(['data' => ['metrics' => ['active', 'stat', 'at_risk', 'completed_today'], 'jobs' => [['tier', 'visual_status', 'sla' => ['at_risk', 'label']]]]]);

            $this->getJson('/api/mobile/v1/evs/queue')
                ->assertOk()
                ->assertJsonPath('data.turns.0.id', $fixtures['evs']->evs_request_id)
                ->assertJsonPath('data.turns.0.sla.label', '5 min 0 sec overdue')
                ->assertJsonStructure(['data' => ['metrics' => ['pending', 'overdue', 'isolation', 'completed_today'], 'turns' => [['tier', 'visual_status', 'sla' => ['at_risk', 'label']]]]]);

            $this->assertHighValueMobileReadShapes($fixtures);
        } finally {
            Carbon::setTestNow();
        }
    }

    /** @param array<string, mixed> $fixtures */
    private function assertHighValueMobileReadShapes(array $fixtures): void
    {
        $this->getJson('/api/mobile/v1/rtdc/house')
            ->assertOk()
            ->assertJsonStructure(['data' => ['occupancy' => ['occupied', 'staffed', 'percent'], 'net_bed_need', 'pending_placements', 'ed_boarding', 'units']]);

        $this->getJson('/api/mobile/v1/rtdc/bed-requests')
            ->assertOk()
            ->assertJsonPath('data.0.id', $fixtures['bed_request']->bed_request_id)
            ->assertJsonStructure(['data' => [['id', 'source', 'service', 'acuity_tier', 'tier', 'visual_status', 'required_unit_type', 'at']]]);

        $this->getJson('/api/mobile/v1/for-you?persona=bed_manager')
            ->assertOk()
            ->assertJsonStructure(['data' => [['id', 'tier', 'visual_status', 'status_detail' => ['value', 'label']]]]);

        $orBoard = $this->getJson('/api/mobile/v1/or/board')
            ->assertOk()
            ->assertJsonStructure(['data' => ['rooms', 'metrics' => ['running', 'turnover', 'available', 'total', 'avg_turnover_min']]]);
        $this->assertTrue($orBoard->json('data.source.synthetic'));
        $this->assertSame($orBoard->json('data.source.status') !== 'fresh', $orBoard->json('meta.stale'));
        if ($orBoard->json('data.rooms') !== []) {
            $this->assertArrayHasKey('visual_status', $orBoard->json('data.rooms.0'));
        }

        $this->getJson('/api/mobile/v1/command/house')
            ->assertOk()
            ->assertJsonStructure(['data' => ['strain', 'hero', 'generated_at']]);

        $this->getJson('/api/mobile/v1/ops/inbox')
            ->assertOk()
            ->assertJsonPath('data.0.approval_uuid', $fixtures['approval']->approval_uuid)
            ->assertJsonStructure(['data' => [['approval_uuid', 'title', 'tier', 'visual_status', 'requested_at']]]);

        $this->getJson('/api/mobile/v1/staffing/overview')
            ->assertOk()
            ->assertJsonPath('data.queue.0.staffing_request_id', $fixtures['staffing']->staffing_request_id)
            ->assertJsonStructure(['data' => ['metrics' => ['open_requests', 'at_risk_units', 'critical_gaps', 'coverage_pct', 'stat_requests', 'total_gap_headcount'], 'queue']]);

        $this->getJson('/api/mobile/v1/improvement/pdsa')
            ->assertOk()
            ->assertJsonPath('data.0.id', $fixtures['pdsa']->pdsa_cycle_id)
            ->assertJsonStructure(['data' => [['id', 'title', 'status', 'owner', 'objective', 'target_date']]]);

        $this->getJson('/api/mobile/v1/altitude/home?persona=bed_manager')
            ->assertOk()
            ->assertJsonPath('data.altitude', 'A0')
            ->assertJsonPath('data.persona.role_id', 'bed_manager')
            ->assertJsonStructure(['data' => ['status' => ['value', 'label'], 'tiles', 'for_you_head', 'activity']]);

        $this->getJson('/api/mobile/v1/activity?persona=bed_manager')
            ->assertOk()
            ->assertJsonPath('data.0.event_uuid', $fixtures['activity']['event_uuid'])
            ->assertJsonStructure(['data' => [['event_uuid', 'event_type', 'occurred_at', 'domain', 'phi_policy']]]);
    }

    /**
     * Every surface must read the same occupancy. With no census_snapshots rows (fresh
     * dataset / snapshot pipeline not running), the executive brief must fall back to the
     * live bed board instead of reporting 0% while /rtdc/house reports the real number.
     */
    public function test_command_house_occupancy_matches_the_live_census_when_snapshots_are_absent(): void
    {
        $this->seed(RtdcSeeder::class); // units + beds spine, deliberately no census_snapshots
        Sanctum::actingAs($this->user(), ['mobile:read']);

        // Occupy some beds so 0% (empty house) can't trivially satisfy the comparison.
        DB::table('prod.beds')->whereIn(
            'bed_id',
            DB::table('prod.beds')->where('is_deleted', false)->limit(40)->pluck('bed_id')
        )->update(['status' => 'occupied']);

        $livePercent = $this->getJson('/api/mobile/v1/rtdc/house')
            ->assertOk()
            ->json('data.occupancy.percent');

        $hero = collect($this->getJson('/api/mobile/v1/command/house')->assertOk()->json('data.hero'));
        $occupancy = $hero->firstWhere('key', 'occupancy');

        $this->assertNotNull($occupancy, 'command/house hero metrics must include occupancy');
        $this->assertGreaterThan(0, $livePercent, 'seeded census should not be empty');
        $this->assertSame($livePercent, $occupancy['value'],
            'executive occupancy must agree with the live RTDC census');
    }

    public function test_mobile_occupancy_matches_the_web_cockpit_for_the_same_inpatient_snapshot(): void
    {
        $this->seed(RtdcSeeder::class);
        Sanctum::actingAs($this->user(), ['mobile:read']);

        $captured = now();
        foreach (DB::table('prod.units')->where('is_deleted', false)->get() as $unit) {
            $staffed = (int) $unit->staffed_bed_count;
            $occupied = in_array($unit->type, config('hospital.inpatient_unit_types'), true)
                ? intdiv($staffed, 2) : $staffed;
            DB::table('prod.census_snapshots')->insert([
                'unit_id' => $unit->unit_id, 'captured_at' => $captured, 'staffed_beds' => $staffed,
                'occupied' => $occupied, 'available' => $staffed - $occupied, 'blocked' => 0,
                'acuity_adjusted_capacity' => $staffed - $occupied, 'created_at' => $captured, 'updated_at' => $captured,
            ]);
        }

        $mobile = $this->getJson('/api/mobile/v1/rtdc/house')->assertOk()->json('data.occupancy');
        $web = collect(app(CommandCenterDataService::class)->build()['heroMetrics'])->firstWhere('key', 'occupancy');
        $this->assertSame(500, $mobile['staffed']);
        $this->assertGreaterThan(0, $mobile['occupied']);
        $this->assertSame($web['value'], $mobile['percent']);
    }

    private function user(): User
    {
        $user = new User;
        $user->name = 'BFF Test';
        $user->email = 'bfftest@example.com';
        $user->username = 'bfftest';
        $user->password = bcrypt('secret-test-password');
        $user->role = 'admin';
        $user->workflow_preference = 'rtdc';
        $user->save();

        return $user;
    }

    /**
     * @return array<string, string>
     */
    private function documentedReadEnvelopeEndpoints(User $user): array
    {
        $bedRequest = BedRequest::create([
            'patient_ref' => 'SECRET-MRN-BFF-ENVELOPE',
            'source' => 'ed',
            'service' => 'Medicine',
            'acuity_tier' => 1,
            'status' => 'pending',
        ]);
        $patientContextRef = app(MobilePatientContextService::class)->contextRefFor($bedRequest->patient_ref);
        $activityEvent = app(OperationalActivityLedger::class)->record('barrier.resolved', [
            'actor_user_id' => $user->id,
            'actor_role' => 'charge_nurse',
            'domain' => 'rtdc',
            'scope' => ['barrier_id' => 321],
            'status' => ['previous' => 'open', 'current' => 'resolved', 'severity' => 'info'],
            'entities' => [['entity_type' => 'barrier', 'entity_ref' => '321']],
        ]);
        $approval = $this->eddyApproval($user);
        $conversation = EddyConversation::create([
            'eddy_conversation_uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'title' => 'Mobile BFF fixture',
            'surface' => 'rtdc',
            'origin' => 'hummingbird',
            'pinned_context' => [],
        ]);
        $staffingRequest = StaffingRequest::create([
            'request_uuid' => (string) Str::uuid(),
            'unit_label' => '3 West',
            'role' => 'rn',
            'shift_date' => now()->toDateString(),
            'shift' => 'day',
            'request_type' => 'fill_gap',
            'priority' => 'urgent',
            'status' => 'requested',
            'headcount_needed' => 1,
            'is_deleted' => false,
        ]);
        $patientCommunicationWorkItem = $this->patientCommunicationWorkItem($user);

        return [
            '/activity' => '/api/mobile/v1/activity?persona=bed_manager',
            '/altitude/home' => '/api/mobile/v1/altitude/home?persona=bed_manager',
            '/altitude/workspace/{domain}' => '/api/mobile/v1/altitude/workspace/rtdc?persona=bed_manager',
            '/command/house' => '/api/mobile/v1/command/house',
            '/drills/{itemUuid}' => "/api/mobile/v1/drills/bedreq-{$bedRequest->bed_request_id}?persona=bed_manager",
            '/eddy/approvals' => '/api/mobile/v1/eddy/approvals',
            '/eddy/approvals/{uuid}' => "/api/mobile/v1/eddy/approvals/{$approval->approval_uuid}",
            '/eddy/context/{scopeRef}' => "/api/mobile/v1/eddy/context/{$activityEvent['event_uuid']}?persona=bed_manager",
            '/eddy/conversations' => '/api/mobile/v1/eddy/conversations',
            '/eddy/conversations/{uuid}' => "/api/mobile/v1/eddy/conversations/{$conversation->eddy_conversation_uuid}",
            '/evs/queue' => '/api/mobile/v1/evs/queue',
            '/flow/demo-scenarios' => '/api/mobile/v1/flow/demo-scenarios',
            '/flow/floors' => '/api/mobile/v1/flow/floors',
            '/flow/occupancy/history' => '/api/mobile/v1/flow/occupancy/history?persona=bed_manager',
            '/flow/spaces3d' => '/api/mobile/v1/flow/spaces3d',
            '/flow/window' => '/api/mobile/v1/flow/window?persona=bed_manager',
            '/for-you' => '/api/mobile/v1/for-you?persona=bed_manager',
            '/improvement/opportunities' => '/api/mobile/v1/improvement/opportunities',
            '/improvement/pdsa' => '/api/mobile/v1/improvement/pdsa',
            '/me' => '/api/mobile/v1/me',
            '/me/sessions' => '/api/mobile/v1/me/sessions',
            '/ops/inbox' => '/api/mobile/v1/ops/inbox',
            '/or/board' => '/api/mobile/v1/or/board',
            '/patient-communications/inbox' => '/api/mobile/v1/patient-communications/inbox',
            '/patient-communications/threads/{workItemUuid}' => "/api/mobile/v1/patient-communications/threads/{$patientCommunicationWorkItem->work_item_uuid}",
            '/patient-communications/threads/{workItemUuid}/route-candidates' => "/api/mobile/v1/patient-communications/threads/{$patientCommunicationWorkItem->work_item_uuid}/route-candidates",
            '/patients/{contextRef}/operational-context' => "/api/mobile/v1/patients/{$patientContextRef}/operational-context?persona=bed_manager",
            '/realtime/config' => '/api/mobile/v1/realtime/config',
            '/rtdc/bed-requests' => '/api/mobile/v1/rtdc/bed-requests',
            '/rtdc/bed-requests/{id}/recommendations' => "/api/mobile/v1/rtdc/bed-requests/{$bedRequest->bed_request_id}/recommendations",
            '/rtdc/census' => '/api/mobile/v1/rtdc/census',
            '/rtdc/house' => '/api/mobile/v1/rtdc/house',
            '/staffing/overview' => '/api/mobile/v1/staffing/overview',
            '/staffing/requests/{id}/candidates' => "/api/mobile/v1/staffing/requests/{$staffingRequest->staffing_request_id}/candidates?persona=staffing_coordinator",
            '/transport/queue' => '/api/mobile/v1/transport/queue?persona=transport',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function seedHighValueReadFixtures(User $user): array
    {
        $bedRequest = BedRequest::create([
            'patient_ref' => 'SECRET-MRN-BFF-SHAPE',
            'source' => 'ed',
            'service' => 'Medicine',
            'acuity_tier' => 1,
            'required_unit_type' => 'med_surg',
            'status' => 'pending',
        ]);
        $transport = TransportRequest::create([
            'request_uuid' => (string) Str::uuid(),
            'request_type' => 'inpatient',
            'priority' => 'stat',
            'status' => 'requested',
            'patient_ref' => 'SECRET-MRN-BFF-TRANSPORT',
            'encounter_ref' => 'SECRET-ENC-BFF-TRANSPORT',
            'origin' => 'ED',
            'destination' => '3 West',
            'transport_mode' => 'wheelchair',
            'requested_at' => now(),
            'needed_at' => now()->addMinutes(10),
            'is_deleted' => false,
        ]);
        $evs = EvsRequest::create([
            'request_uuid' => (string) Str::uuid(),
            'request_type' => 'bed_clean',
            'priority' => 'urgent',
            'status' => 'requested',
            'patient_ref' => 'SECRET-MRN-BFF-EVS',
            'encounter_ref' => 'SECRET-ENC-BFF-EVS',
            'location_label' => '3W-12',
            'turn_type' => 'isolation',
            'isolation_required' => true,
            'requested_at' => now(),
            'needed_at' => now()->subMinutes(5),
            'is_deleted' => false,
        ]);
        $staffing = StaffingRequest::create([
            'request_uuid' => (string) Str::uuid(),
            'unit_label' => '3 West',
            'role' => 'rn',
            'shift_date' => now()->toDateString(),
            'shift' => 'day',
            'request_type' => 'fill_gap',
            'priority' => 'stat',
            'status' => 'requested',
            'headcount_needed' => 1,
            'needed_by' => now()->addHour(),
            'is_deleted' => false,
        ]);
        $pdsa = PdsaCycle::create([
            'title' => 'Discharge-before-noon pull',
            'status' => 'active',
            'owner' => 'PI Lead',
            'objective' => 'Move discharge readiness earlier.',
            'started_at' => now()->subDay(),
            'target_date' => now()->addWeek()->toDateString(),
            'is_deleted' => false,
        ]);
        DB::table('prod.improvement_opportunities')->insert([
            'title' => 'Transport SLA Compliance',
            'description' => 'Reduce avoidable waits for patient movement.',
            'department' => 'Transport',
            'priority' => 'High',
            'status' => 'Open',
            'estimated_impact' => 70,
            'is_deleted' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $approval = $this->eddyApproval($user);
        $activity = app(OperationalActivityLedger::class)->record('bed_request.created', [
            'actor_user_id' => $user->id,
            'actor_role' => 'bed_manager',
            'domain' => 'rtdc',
            'scope' => ['bed_request_id' => $bedRequest->bed_request_id, 'patient_ref' => $bedRequest->patient_ref],
            'status' => ['previous' => 'none', 'current' => 'pending', 'severity' => 'warning'],
            'entities' => [[
                'entity_type' => 'bed_request',
                'entity_ref' => (string) $bedRequest->bed_request_id,
                'patient_ref' => $bedRequest->patient_ref,
            ]],
        ]);

        return [
            'bed_request' => $bedRequest,
            'transport' => $transport,
            'evs' => $evs,
            'staffing' => $staffing,
            'pdsa' => $pdsa,
            'approval' => $approval,
            'activity' => $activity,
        ];
    }

    private function eddyApproval(User $user): Approval
    {
        $recommendation = Recommendation::create([
            'recommendation_uuid' => (string) Str::uuid(),
            'recommendation_type' => 'eddy_barrier',
            'scope_type' => 'rtdc',
            'title' => 'Imaging delay blocking discharges',
            'rationale' => 'Two discharges held on pending CT reads.',
            'risk_level' => 'low',
            'status' => 'draft',
            'created_by_source' => 'eddy',
            'expected_impact' => [],
            'evidence' => ['runner_up' => 'Escalate to radiology charge.', 'tier' => 'T1'],
        ]);

        $action = OperationalAction::create([
            'action_uuid' => (string) Str::uuid(),
            'recommendation_id' => $recommendation->recommendation_id,
            'action_type' => 'flag_barrier',
            'status' => 'draft',
            'payload' => ['unit' => '3W', 'barrier' => 'imaging'],
        ]);

        return Approval::create([
            'approval_uuid' => (string) Str::uuid(),
            'action_id' => $action->action_id,
            'status' => 'pending',
            'requested_by_user_id' => $user->id,
            'reason' => 'Mobile BFF route fixture.',
        ]);
    }

    private function authGateSamplePath(string $path): string
    {
        return strtr($path, [
            '{domain}' => 'rtdc',
            '{itemUuid}' => 'bedreq-1',
            '{workItemUuid}' => '00000000-0000-0000-0000-000000000000',
            // Route-model authorization is tested after the exact opaque
            // patient-context grammar accepts the request. A malformed handle
            // correctly 404s before Sanctum and would not exercise this test's
            // authentication gate.
            '{contextRef}' => 'ptok_000000000000000000000000',
            '{scopeRef}' => 'house',
            '{uuid}' => '00000000-0000-0000-0000-000000000000',
            '{id}' => '1',
        ]);
    }

    private function patientCommunicationWorkItem(User $user): ThreadWorkItem
    {
        $unit = Unit::query()->where('is_deleted', false)->firstOrFail();
        $policyVersion = 'mobile-bff-test-v1';
        $poolKey = 'mobile-bff-pool';
        $poolDigest = $this->app->make(PatientHmac::class)->digest(
            'messaging-pool-ref',
            $policyVersion.'|'.$poolKey,
        );
        config([
            'nightingale.enabled' => true,
            'nightingale.features.messaging' => true,
            'nightingale.messaging' => [
                'governance_status' => 'approved',
                'policy_version' => $policyVersion,
                'urgent_guidance_version' => 'mobile-bff-guidance-v1',
                'urgent_guidance_text' => 'For immediate help, use the approved bedside or emergency route.',
                'default_response_window' => 'The care team usually responds within one hour.',
                'topics' => [
                    'care_question' => [
                        'label' => 'Question for my care team',
                        'description' => 'Ask a non-urgent question about current hospital care.',
                        'responsibility_pool_key' => $poolKey,
                    ],
                ],
            ],
            'nightingale.staff_messaging' => [
                'enabled' => true,
                'governance_status' => 'approved',
                'consumer_key' => 'patient-message-staff-inbox-v1',
                'pilot_unit_ids' => [$unit->getKey()],
                'heartbeat_ttl_seconds' => 120,
                'batch_size' => 100,
            ],
        ]);

        $encounter = Encounter::query()->create([
            'patient_ref' => 'mobile-bff-patient-'.Str::lower(Str::random(12)),
            'unit_id' => $unit->getKey(),
            'admitted_at' => now()->subDay(),
            'acuity_tier' => 2,
            'status' => 'active',
            'is_deleted' => false,
        ]);

        $principal = PatientPrincipal::query()->create([
            'principal_uuid' => (string) Str::uuid7(),
            'principal_type' => 'patient',
            'display_name' => 'Mobile BFF Patient',
            'status' => 'active',
            'is_active' => true,
        ]);
        $grant = PatientEncounterAccessGrant::query()->create([
            'grant_uuid' => (string) Str::uuid7(),
            'principal_id' => $principal->getKey(),
            'encounter_uuid' => (string) Str::uuid7(),
            'source_encounter_id' => $encounter->getKey(),
            'source_encounter_ref_digest' => hash('sha256', (string) Str::uuid7()),
            'source_system_key' => 'mobile-bff-test',
            'relationship' => 'self',
            'scopes' => ['messaging:read', 'messaging:write'],
            'purpose_of_use' => 'treatment',
            'status' => 'active',
            'valid_from' => now()->subMinute(),
            'grant_reason' => 'Mobile BFF envelope fixture.',
        ]);
        $thread = PatientMessageThread::query()->create([
            'thread_uuid' => (string) Str::uuid7(),
            'access_grant_id' => $grant->getKey(),
            'opened_by_principal_id' => $principal->getKey(),
            'topic_code' => 'care_question',
            'topic_label' => 'Question for my care team',
            'topic_description' => 'A non-urgent question about current hospital care.',
            'status' => 'open',
            'ownership_state' => 'assigned',
            'routing_policy_version' => $policyVersion,
            'expected_response_window' => 'The care team usually responds within one hour.',
            'urgent_guidance_version' => 'mobile-bff-guidance-v1',
            'responsibility_pool_ref_digest' => $poolDigest,
            'creation_idempotency_key_digest' => hash('sha256', 'mobile-bff-create'),
            'creation_request_payload_digest' => hash('sha256', 'mobile-bff-payload'),
            'version' => 2,
            'last_message_at' => now(),
        ]);
        $outbox = PatientNotificationOutbox::query()->create([
            'outbox_uuid' => (string) Str::uuid7(),
            'principal_id' => $principal->getKey(),
            'access_grant_id' => $grant->getKey(),
            'aggregate_type' => 'patient_message_thread',
            'aggregate_uuid' => $thread->thread_uuid,
            'event_type' => 'patient.messaging.thread_created',
            'destination' => 'staff_inbox',
            'routing_metadata' => ['schema_version' => 1, 'content_included' => false],
            'idempotency_key_digest' => hash('sha256', 'mobile-bff-outbox'),
            'available_at' => now(),
            'occurred_at' => now(),
        ]);
        $pool = ResponsibilityPool::query()->create([
            'pool_uuid' => (string) Str::uuid7(),
            'pool_key_digest' => $poolDigest,
            'topic_code' => 'care_question',
            'display_name' => 'Mobile BFF Care Team',
            'routing_policy_version' => $policyVersion,
            'scope_type' => 'enterprise',
            'status' => 'active',
            'response_target_minutes' => 30,
            'escalation_target_minutes' => 60,
        ]);
        PoolMembership::query()->create([
            'membership_uuid' => (string) Str::uuid7(),
            'responsibility_pool_id' => $pool->getKey(),
            'staff_user_id' => $user->getKey(),
            'membership_role' => 'supervisor',
            'availability_state' => 'active',
            'can_claim' => true,
            'can_reply' => true,
            'can_reroute' => true,
            'can_close' => true,
            'effective_from' => now()->subMinute(),
        ]);

        return ThreadWorkItem::query()->create([
            'work_item_uuid' => (string) Str::uuid7(),
            'message_thread_id' => $thread->getKey(),
            'access_grant_id' => $grant->getKey(),
            'responsibility_pool_id' => $pool->getKey(),
            'status' => 'open',
            'ownership_state' => 'pool_owned',
            'source_thread_version' => 2,
            'row_version' => 1,
            'last_outbox_id' => $outbox->getKey(),
            'first_routed_at' => now(),
            'due_at' => now()->addMinutes(30),
            'escalate_at' => now()->addMinutes(60),
            'last_message_at' => now(),
        ]);
    }

    /**
     * @return array<int, string>
     */
    private function readEndpointsWithoutWebHandoff(): array
    {
        return [
            '/me/sessions',
            '/realtime/config',
        ];
    }

    /**
     * @return array<int, string>
     */
    private function laravelMobileRouteInventory(): array
    {
        return collect(Route::getRoutes())
            ->filter(fn ($route): bool => str_starts_with($route->uri(), self::MOBILE_ROUTE_PREFIX.'/'))
            ->flatMap(function ($route) {
                $path = substr($route->uri(), strlen(self::MOBILE_ROUTE_PREFIX));

                return collect($route->methods())
                    ->reject(fn (string $method): bool => $method === 'HEAD')
                    ->map(fn (string $method): string => "{$method} {$path}");
            })
            ->sort()
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    private function openApiMobileRouteInventory(): array
    {
        $contract = Yaml::parseFile(base_path(self::OPENAPI_CONTRACT));
        $operations = ['get', 'post', 'put', 'patch', 'delete'];

        return collect($contract['paths'] ?? [])
            ->reject(fn (array $pathItem, string $path): bool => str_starts_with($path, '/auth/'))
            ->flatMap(function (array $pathItem, string $path) use ($operations) {
                return collect($pathItem)
                    ->keys()
                    ->filter(fn (string $method): bool => in_array($method, $operations, true))
                    ->map(fn (string $method): string => strtoupper($method).' '.$path);
            })
            ->sort()
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    private function openApiMobileReadPaths(): array
    {
        $contract = Yaml::parseFile(base_path(self::OPENAPI_CONTRACT));

        return collect($contract['paths'] ?? [])
            ->reject(fn (array $pathItem, string $path): bool => str_starts_with($path, '/auth/'))
            ->filter(fn (array $pathItem): bool => isset($pathItem['get']))
            ->keys()
            ->sort()
            ->values()
            ->all();
    }
}
