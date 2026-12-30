<?php

namespace App\Http\Middleware;

use App\Authorization\Capability;
use App\Services\Authorization\AdminScopeService;
use App\Services\Authorization\RoleCapabilityService;
use App\Services\Branding\BrandingResolver;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $authorization = app(RoleCapabilityService::class);
        $allows = fn (Capability $capability): bool => $user !== null
            && $authorization->allows($user, $capability);
        $usesAdminScope = $allows(Capability::ViewAdministration)
            || $allows(Capability::ViewIntegrations)
            || $allows(Capability::ViewEnterpriseSetup);

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user() ? array_merge(
                    $request->user()->toArray(),
                    ['must_change_password' => (bool) $request->user()->must_change_password]
                ) : null,
                // Keep the Spatie-only field for compatibility while exposing
                // the reconciled roles/capabilities as the new contract.
                'roles' => $user ? $user->getRoleNames()->toArray() : [],
                'effective_roles' => $user ? $authorization->effectiveRoleIds($user) : [],
                'capabilities' => $user
                    ? array_map(fn (Capability $capability): string => $capability->value, $authorization->effectiveCapabilities($user))
                    : [],
                'is_admin' => $allows(Capability::ViewAdministration),
                'can' => [
                    'view_administration' => $allows(Capability::ViewAdministration),
                    'view_identity' => $allows(Capability::ViewIdentity),
                    'manage_identity' => $allows(Capability::ManageIdentity),
                    'manage_privileges' => $allows(Capability::ManagePrivileges),
                    'view_user_audit' => $allows(Capability::ViewAudit),
                    'view_access_reviews' => $allows(Capability::ViewAccessReviews),
                    'manage_access_reviews' => $allows(Capability::ManageAccessReviews),
                    'view_authorization' => $allows(Capability::ViewAuthorization),
                    'view_system_health' => $allows(Capability::ViewSystemHealth),
                    'run_diagnostics' => $allows(Capability::RunDiagnostics),
                    'view_enterprise_setup' => $allows(Capability::ViewEnterpriseSetup),
                    'manage_enterprise_setup' => $allows(Capability::ManageEnterpriseSetup),
                    'manage_facility_administration' => $allows(Capability::ManageFacilityAdministration),
                    'manage_staffing_alignment' => $allows(Capability::ManageEnterpriseSetup),
                    'view_integrations' => $allows(Capability::ViewIntegrations),
                    'manage_integrations' => $allows(Capability::ManageIntegrationConfiguration),
                    'operate_integrations' => $allows(Capability::OperateIntegrations),
                    'approve_integration_changes' => $allows(Capability::ApproveIntegrationChanges),
                    'manage_data_stewardship' => $allows(Capability::ManageDataStewardship),
                    'view_patient_communications' => $allows(Capability::ViewPatientCommunications),
                    'respond_patient_communications' => $allows(Capability::RespondPatientCommunications),
                    'view_care_pathway_catalog' => $allows(Capability::ViewCarePathwayCatalog),
                    'view_cockpit_policy' => $allows(Capability::ViewCockpitPolicy),
                    'view_controlled_substances' => $user?->can('viewControlledSubstanceOperations') ?? false,
                ],
            ],
            // Hospital branding (logo area, header accent, active navigation
            // marker). Lazy, so it is only resolved for page responses.
            'branding' => fn (): array => app(BrandingResolver::class)->clientContract(),
            'adminScope' => $usesAdminScope
                ? app(AdminScopeService::class)->clientContract($request)
                : null,
            // Eddy ships disabled — the dock only mounts when this is true.
            'eddy' => [
                'enabled' => (bool) config('services.eddy.enabled'),
            ],
            // Part X (X4): the Arena's governed AI copilot ships disabled — the
            // copilot pane only mounts when this is true (independent of ARENA_ENABLED).
            'arena' => [
                'ai_enabled' => (bool) config('services.arena.ai_enabled'),
                // FLOW-4D adherence surface (plan §8 C5): pre-composed with the
                // Arena gate so the navigator holds ONE boolean and can never
                // render the surface while its API would 404. Lens gating stays
                // per-request server-side.
                'conformance_enabled' => (bool) config('services.arena.enabled')
                    && (bool) config('services.flow4d.conformance'),
            ],
            // FLOW-4D governed-pathway progress surface (plan §8 Phase D). Pre-
            // composed with the care-pathways serving gate so the drawer holds
            // ONE boolean and can never render a patient's real assigned-pathway
            // progress while the read service would return nothing. The DRG
            // catalog serving path stays dark (plan G-9); the synthetic demo
            // overlay is separate and rides features.care_pathways_demo.
            'flow4d' => [
                'pathway_progress_enabled' => (bool) config('services.flow4d.pathway_progress')
                    && (bool) config('care-pathways.assignment_enabled'),
            ],
            // Feature flags the frontend reads to gate nav + surfaces. Virtual
            // Rounds ships disabled; the nav item stays hidden (never a dead
            // link) until VIRTUAL_ROUNDS_ENABLED is on — matching the server
            // route gate (EnsureRoundsEnabled) so nav and route never disagree.
            'features' => [
                'arena' => (bool) config('services.arena.enabled'),
                // A read-only synthetic journey; independent from every real
                // catalog, assignment, patient, Hummingbird, and Eddy gate.
                'care_pathways_demo' => (bool) config('care-pathways.demo.enabled'),
                // Read-only governance examination surface for the inactive
                // catalog; gated identically to the governance JSON API so nav
                // and route never disagree. Never a clinical-serving gate.
                'care_pathways_catalog' => (bool) config('care-pathways.governance_enabled'),
                'virtual_rounds' => (bool) config('rounds.enabled'),
                // Home Hospital ships disabled; nav stays hidden (never a dead
                // link) until HOME_HOSPITAL_ENABLED is on — matching the server
                // route gate (EnsureHomeHospitalEnabled).
                'home_hospital' => (bool) config('home_hospital.enabled'),
                // The staff workspace is visible only when the whole patient
                // messaging chain and its independent governance gate are live.
                'patient_communications' => (bool) config('nightingale.enabled', false)
                    && (bool) config('nightingale.features.messaging', false)
                    && (bool) config('nightingale.staff_messaging.enabled', false)
                    && config('nightingale.staff_messaging.governance_status') === 'approved',
            ],
            'workflow' => $request->session()->get('workflow'),
            'flash' => [
                'message' => fn () => $request->session()->get('message'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'app' => [
                'name' => config('app.name'),
                'env' => config('app.env'),
            ],
            'ziggy' => [
                'url' => $request->url(),
                'port' => $request->getPort(),
                'defaults' => [],
                'routes' => app('router')->getRoutes()->getRoutesByName() ?? [],
            ],
        ];
    }
}
