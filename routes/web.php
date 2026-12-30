<?php

use App\Http\Controllers\Admin\AccessReviewController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminScopeController;
use App\Http\Controllers\Admin\AiProviderPolicyController;
use App\Http\Controllers\Admin\AuthorizationCatalogController;
use App\Http\Controllers\Admin\AuthProviderController;
use App\Http\Controllers\Admin\BrandingController;
use App\Http\Controllers\Admin\CockpitPolicyController;
use App\Http\Controllers\Admin\DataProtectionController;
use App\Http\Controllers\Admin\EnterpriseRegistryController;
use App\Http\Controllers\Admin\ExternalIdentityController;
use App\Http\Controllers\Admin\IdentityPurgeController;
use App\Http\Controllers\Admin\SystemHealthController;
use App\Http\Controllers\Admin\UserAccessAssignmentController;
use App\Http\Controllers\Admin\UserAuditController;
use App\Http\Controllers\Admin\UserBulkLifecycleController;
use App\Http\Controllers\Analytics;
use App\Http\Controllers\Analytics\LabTatController;
use App\Http\Controllers\Analytics\PharmacyTatController;
use App\Http\Controllers\Analytics\RadiologyTatController;
use App\Http\Controllers\CarePathwayCatalogPageController;
use App\Http\Controllers\CarePathwayDemoPageController;
use App\Http\Controllers\CommandCenterController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DemoHealthController;
use App\Http\Controllers\Deployment\DeploymentConsoleController;
use App\Http\Controllers\DesignController;
use App\Http\Controllers\EDDashboardController;
use App\Http\Controllers\HomeDashboardController;
use App\Http\Controllers\Integrations\IntegrationConsoleController;
use App\Http\Controllers\LabController;
use App\Http\Controllers\Operations;
use App\Http\Controllers\Ops\OpsConsoleController;
use App\Http\Controllers\PatientCommunicationController;
use App\Http\Controllers\PharmacyController;
use App\Http\Controllers\Predictions;
use App\Http\Controllers\ProcessAnalysisController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RadiologyController;
use App\Http\Controllers\RTDCController;
use App\Http\Controllers\RTDCDashboardController;
use App\Http\Controllers\Staffing\StaffingDashboardController;
use App\Http\Controllers\Transport\TransportDashboardController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\EnsureArenaEnabled;
use App\Http\Middleware\EnsureCarePathwayDemoEnabled;
use App\Http\Middleware\EnsureCarePathwayGovernanceEnabled;
use App\Http\Middleware\EnsureHomeHospitalEnabled;
use App\Http\Middleware\EnsureRoundsEnabled;
use App\Http\Middleware\ProtectPatientCommunicationResponse;
use App\Http\Middleware\SessionAuthMiddleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Process Analysis API Routes
Route::get('/improvement/api/nursing-operations', [ProcessAnalysisController::class, 'getNursingOperations'])
    ->middleware('auth');

// Rolling-demo health (FEEDBACK Wave 5) — public status for uptime monitors: last refresh,
// source freshness, scheduler liveness. 200 healthy / 503 not. No PHI.
Route::get('/up/demo', DemoHealthController::class);

// Root route - redirect to login or dashboard based on auth state
Route::get('/', function (Request $request) {
    if (auth()->check()) {
        return redirect()->route('dashboard');
    }

    return redirect()->route('login');
});

// Authenticated demo routes.
//
// SessionAuthMiddleware is the existing local/demo auto-login gate. Keeping it
// Direct viewer URLs create a valid session here, while API routes retain their
// normal web-session authentication.
// Hospital logos. Public because the sign-in page shows them; the files are
// sanitized on upload and served with a locked-down policy.
Route::get('/branding/{profile}/{slot}', [BrandingController::class, 'asset'])
    ->whereNumber('profile')
    ->whereIn('slot', ['logo-light', 'logo-dark', 'mark'])
    // A cacheable public image must not start a session or set cookies.
    ->withoutMiddleware('web')
    ->middleware('throttle:branding-asset')
    ->name('branding.asset');

Route::middleware([SessionAuthMiddleware::class])
    ->group(function () {
        // RTDC Routes
        Route::prefix('rtdc')->group(function () {
            Route::post('/update-red-stretch-plan', [RTDCController::class, 'updateRedStretchPlan'])->name('rtdc.update-red-stretch-plan');
        });

        // Dashboard Routes — Zephyrus 2.0 P4a (D4, permanent): the five legacy
        // overviews redirect into the cockpit drill layer so every old bookmark
        // opens the matching DrillModal over /dashboard. Route names survive
        // because /improvement/overview and setPreference() resolve them. The
        // config flag is the rollback lever: COCKPIT_OVERVIEW_REDIRECTS=false
        // re-serves the original overview pages without a code revert.
        $legacyOverviews = [
            'dashboard.rtdc' => ['/dashboard/rtdc', 'rtdc', [RTDCDashboardController::class, 'index']],
            'dashboard.perioperative' => ['/dashboard/perioperative', 'periop', [DashboardController::class, 'index']],
            'dashboard.emergency' => ['/dashboard/emergency', 'ed', [EDDashboardController::class, 'index']],
            'dashboard.improvement' => ['/dashboard/improvement', 'quality', [DashboardController::class, 'improvement']],
            'dashboard.transport' => ['/dashboard/transport', 'flow', [TransportDashboardController::class, 'dashboard']],
        ];
        foreach ($legacyOverviews as $name => [$uri, $drillDomain, $legacyAction]) {
            if (config('cockpit.overview_redirects_enabled')) {
                Route::get($uri, fn () => redirect("/dashboard?drill={$drillDomain}"))->name($name);
            } else {
                Route::get($uri, $legacyAction)->name($name);
            }
        }
        Route::get('/dashboard', [CommandCenterController::class, 'index'])->name('dashboard');

        Route::get('/care-pathways/demo', CarePathwayDemoPageController::class)
            ->middleware(EnsureCarePathwayDemoEnabled::class)
            ->name('care-pathways.demo');

        // Read-only examination surface for the governed (inactive) DRG catalog.
        // Gated identically to the governance JSON API: feature flag + capability.
        Route::middleware([
            EnsureCarePathwayGovernanceEnabled::class,
            'can:viewCarePathwayCatalog',
        ])->group(function (): void {
            Route::get('/care-pathways/catalog', [CarePathwayCatalogPageController::class, 'index'])
                ->name('care-pathways.catalog');
            Route::get('/care-pathways/catalog/{versionUuid}', [CarePathwayCatalogPageController::class, 'show'])
                ->whereUuid('versionUuid')
                ->name('care-pathways.catalog.show');
        });

        // Radiology Workspace — keep this group ahead of RTDC so existing RTDC
        // bookmark ordering and the standalone /radiology URLs remain stable.
        Route::prefix('radiology')->name('radiology.')->group(function () {
            Route::get('/', [RadiologyController::class, 'index'])->name('flow-board');
            Route::get('/worklist', [RadiologyController::class, 'worklist'])->name('worklist');
            Route::get('/modality', [RadiologyController::class, 'modality'])->name('modality');
            Route::get('/reads', [RadiologyController::class, 'reads'])->name('reads');
        });

        Route::prefix('lab')->name('lab.')->group(function () {
            Route::get('/', [LabController::class, 'index'])->name('flow-board');
            Route::get('/specimens', [LabController::class, 'specimens'])->name('specimens');
            Route::get('/pending-decisions', [LabController::class, 'pendingDecisions'])->name('pending-decisions');
            Route::get('/blood-bank', [LabController::class, 'bloodBank'])->name('blood-bank');
            Route::get('/anatomic-path', [LabController::class, 'anatomicPathology'])->name('anatomic-path');
        });

        Route::prefix('pharmacy')->name('pharmacy.')->group(function () {
            Route::get('/', [PharmacyController::class, 'index'])->name('flow-board');
            Route::get('/discharge-meds', [PharmacyController::class, 'dischargeMeds'])->name('discharge-meds');
            Route::get('/iv-room', [PharmacyController::class, 'ivRoom'])->name('iv-room');
            Route::get('/dispense', [PharmacyController::class, 'dispense'])->name('dispense');
            Route::get('/controlled', [PharmacyController::class, 'controlled'])->name('controlled');
        });

        // Improvement Routes
        Route::prefix('improvement')->name('improvement.')->group(function () {
            Route::get('/overview', [DashboardController::class, 'overview'])->name('overview');
            Route::get('/bottlenecks', [DashboardController::class, 'bottlenecks'])->name('bottlenecks');
            Route::get('/process', [ProcessAnalysisController::class, 'index'])->name('process');
            Route::get('/root-cause', [DashboardController::class, 'rootCause'])->name('root-cause');
            Route::post('/process/layout', [ProcessAnalysisController::class, 'saveLayout'])->name('process.saveLayout');
            Route::get('/process/layout', [ProcessAnalysisController::class, 'getLayout'])->name('process.getLayout');
            Route::post('/process/viewport', [ProcessAnalysisController::class, 'saveViewport'])->name('process.saveViewport');
            Route::get('/library', [DashboardController::class, 'library'])->name('library');
            Route::get('/active', [DashboardController::class, 'active'])->name('active');
            Route::get('/opportunities', [DashboardController::class, 'opportunities'])->name('opportunities');

            // PDSA Routes
            Route::prefix('pdsa')->name('pdsa.')->group(function () {
                Route::get('/', [DashboardController::class, 'pdsaIndex'])->name('index');
                Route::post('/', [DashboardController::class, 'pdsaStore'])->name('store');
                // /create must precede /{id} so it isn't captured as a show param.
                Route::get('/create', [DashboardController::class, 'pdsaCreate'])->name('create');
                Route::get('/{id}', [DashboardController::class, 'pdsaShow'])->name('show');
            });
        });

        // RTDC Routes
        Route::prefix('rtdc')->name('rtdc.')->group(function () {
            // Analytics Routes
            Route::prefix('analytics')->name('analytics.')->group(function () {
                Route::get('/utilization', [RTDCDashboardController::class, 'utilization'])->name('utilization');
                Route::get('/performance', [RTDCDashboardController::class, 'performance'])->name('performance');
                Route::get('/resources', [RTDCDashboardController::class, 'resources'])->name('resources');
                Route::get('/trends', [RTDCDashboardController::class, 'trends'])->name('trends');
            });

            // Operations Routes
            Route::get('/bed-tracking', [RTDCDashboardController::class, 'bedTracking'])->name('bed-tracking');
            Route::get('/patient-flow-navigator', [RTDCDashboardController::class, 'patientFlowNavigator'])->name('patient-flow-navigator');
            Route::get('/ancillary-services', [RTDCDashboardController::class, 'ancillaryServices'])->name('ancillary-services');
            Route::get('/global-huddle', [RTDCDashboardController::class, 'globalHuddle'])->name('global-huddle');
            Route::get('/unit-huddle', [RTDCDashboardController::class, 'unitHuddle'])->name('unit-huddle');
            Route::get('/service-huddle', [RTDCDashboardController::class, 'serviceHuddle'])->name('service-huddle');
            Route::get('/bed-placement', [RTDCDashboardController::class, 'bedPlacement'])->name('bed-placement');
            // Virtual Rounds board (gated by VIRTUAL_ROUNDS_ENABLED — 404 when off).
            Route::get('/virtual-rounds', [RTDCDashboardController::class, 'virtualRounds'])->name('virtual-rounds')
                ->middleware(EnsureRoundsEnabled::class);

            // Predictions Routes
            Route::prefix('predictions')->name('predictions.')->group(function () {
                Route::get('/demand', [RTDCDashboardController::class, 'demandForecast'])->name('demand');
                Route::get('/resources', [RTDCDashboardController::class, 'resourcePlanning'])->name('resources');
                Route::get('/discharge', [RTDCDashboardController::class, 'dischargePriorities'])->name('discharge');
                Route::get('/risk', [RTDCDashboardController::class, 'riskAssessment'])->name('risk');
            });
        });

        // Analytics Routes
        Route::get('/analytics', [Analytics\AnalyticsController::class, 'index'])->name('analytics');
        Route::get('/analytics/live', [Analytics\AnalyticsController::class, 'live'])->name('analytics.live');
        Route::get('/analytics/retrospective', [Analytics\AnalyticsController::class, 'retrospective'])->name('analytics.retrospective');
        Route::get('/analytics/predictive', [Analytics\AnalyticsController::class, 'predictive'])->name('analytics.predictive');
        Route::get('/analytics/process-intelligence', [Analytics\AnalyticsController::class, 'processIntelligence'])->name('analytics.process-intelligence');
        Route::get('/analytics/opportunities', [Analytics\AnalyticsController::class, 'opportunities'])->name('analytics.opportunities');
        Route::get('/analytics/workbench', [Analytics\AnalyticsController::class, 'workbench'])->name('analytics.workbench');
        Route::get('/analytics/data-quality', [Analytics\AnalyticsController::class, 'dataQuality'])->name('analytics.data-quality');
        // Part X (X1) — Patient-Flow Arena Study surface. Gated by ARENA_ENABLED.
        Route::get('/analytics/arena', [Analytics\AnalyticsController::class, 'arena'])->name('analytics.arena')
            ->middleware(EnsureArenaEnabled::class);
        Route::get('/analytics/block-utilization', [Analytics\BlockUtilizationController::class, 'index'])->name('analytics.block-utilization');
        Route::get('/analytics/or-utilization', [Analytics\ORUtilizationController::class, 'index'])->name('analytics.or-utilization');
        Route::get('/analytics/primetime-utilization', [Analytics\PrimetimeUtilizationController::class, 'index'])->name('analytics.primetime-utilization');
        Route::get('/analytics/room-running', [Analytics\RoomRunningController::class, 'index'])->name('analytics.room-running');
        Route::get('/analytics/turnover-times', [Analytics\TurnoverTimesController::class, 'index'])->name('analytics.turnover-times');
        Route::get('/analytics/radiology-tat', RadiologyTatController::class)->name('analytics.radiology-tat');
        Route::get('/analytics/lab-tat', LabTatController::class)->name('analytics.lab-tat');
        Route::get('/analytics/pharmacy-tat', PharmacyTatController::class)->name('analytics.pharmacy-tat');
        Route::get('/analytics/ir-utilization', Analytics\IrSuiteController::class)->name('analytics.ir-utilization');

        // Operations Routes
        Route::get('/operations/room-status', [Operations\RoomStatusController::class, 'index'])->name('operations.room-status');
        Route::get('/operations/block-schedule', [Operations\BlockScheduleController::class, 'index'])->name('operations.block-schedule');
        Route::get('/operations/cases', [Operations\CaseManagementController::class, 'index'])->name('operations.cases');

        // Predictions Routes
        Route::get('/predictions/forecast', [Predictions\UtilizationForecastController::class, 'index'])->name('predictions.forecast');
        Route::get('/predictions/demand', [Predictions\DemandAnalysisController::class, 'index'])->name('predictions.demand');
        Route::get('/predictions/resources', [Predictions\ResourcePlanningController::class, 'index'])->name('predictions.resources');

        // ED Routes
        Route::prefix('ed')->name('ed.')->group(function () {
            // Analytics Routes
            Route::prefix('analytics')->name('analytics.')->group(function () {
                Route::get('/wait-time', [EDDashboardController::class, 'waitTime'])->name('wait-time');
                Route::get('/flow', [EDDashboardController::class, 'flow'])->name('flow');
                Route::get('/resources', [EDDashboardController::class, 'resources'])->name('resources');
            });

            // Operations Routes
            Route::prefix('operations')->name('operations.')->group(function () {
                Route::get('/triage', [EDDashboardController::class, 'triage'])->name('triage');
                Route::get('/treatment', [EDDashboardController::class, 'treatment'])->name('treatment');
                Route::get('/resources', [EDDashboardController::class, 'resourceManagement'])->name('resources');
            });

            // Predictions Routes
            Route::prefix('predictions')->name('predictions.')->group(function () {
                Route::get('/arrival', [EDDashboardController::class, 'arrival'])->name('arrival');
                Route::get('/acuity', [EDDashboardController::class, 'acuity'])->name('acuity');
                Route::get('/resources', [EDDashboardController::class, 'resourcePlanning'])->name('resources');
            });
        });

        // Staffing Office
        Route::get('/staffing', [StaffingDashboardController::class, 'index'])->name('staffing');

        // Patient Communications — the accountable care-team workspace for
        // patient-originated messages. The service re-checks live responsibility-
        // pool membership for every read and mutation in addition to these gates.
        Route::prefix('patient-communications')
            ->name('patient-communications.')
            ->middleware([
                ProtectPatientCommunicationResponse::class,
                'patient.staff-messaging',
                'can:viewPatientCommunications',
            ])
            ->group(function () {
                Route::get('/', [PatientCommunicationController::class, 'index'])->name('index');
                Route::get('/inbox', [PatientCommunicationController::class, 'inbox'])->name('inbox');
                Route::get('/threads/{workItemUuid}', [PatientCommunicationController::class, 'show'])
                    ->whereUuid('workItemUuid')
                    ->name('threads.show');

                Route::middleware(['can:respondPatientCommunications', 'throttle:30,1'])
                    ->group(function () {
                        Route::get('/threads/{workItemUuid}/route-candidates', [PatientCommunicationController::class, 'routeCandidates'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.route-candidates');
                        Route::post('/threads/{workItemUuid}/claim', [PatientCommunicationController::class, 'claim'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.claim');
                        Route::post('/threads/{workItemUuid}/reply', [PatientCommunicationController::class, 'reply'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.reply');
                        Route::post('/threads/{workItemUuid}/close', [PatientCommunicationController::class, 'close'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.close');
                        Route::post('/threads/{workItemUuid}/release', [PatientCommunicationController::class, 'release'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.release');
                        Route::post('/threads/{workItemUuid}/reassign', [PatientCommunicationController::class, 'reassign'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.reassign');
                        Route::post('/threads/{workItemUuid}/reroute', [PatientCommunicationController::class, 'reroute'])
                            ->whereUuid('workItemUuid')
                            ->name('threads.reroute');
                    });
            });

        // Enterprise setup retains facility taxonomy/readiness; integrations have
        // their own strictly gated control plane below.
        Route::get('/admin/enterprise-setup', [DeploymentConsoleController::class, 'index'])
            ->middleware('can:viewDeploymentConsole')
            ->name('admin.enterprise-setup');

        // Hospital branding. Reads need viewDeploymentConsole; every change
        // needs manageDeploymentConfig and is audited.
        Route::get('/admin/branding', [BrandingController::class, 'index'])
            ->middleware('can:viewDeploymentConsole')
            ->name('admin.branding');
        Route::post('/admin/branding/preview', [BrandingController::class, 'preview'])
            // No throttle here: Laravel's default limiter counts per user across
            // routes, so live previews would use up the save allowance below.
            ->middleware('can:viewDeploymentConsole')
            ->name('admin.branding.preview');
        Route::post('/admin/branding', [BrandingController::class, 'update'])
            ->middleware(['can:manageDeploymentConfig', 'throttle:branding-write'])
            ->name('admin.branding.update');
        Route::delete('/admin/branding/{profile}', [BrandingController::class, 'destroy'])
            ->whereNumber('profile')
            ->middleware(['can:manageDeploymentConfig', 'throttle:branding-write'])
            ->name('admin.branding.destroy');

        Route::get('/staffing/administration', [DeploymentConsoleController::class, 'staffingWizard'])
            ->middleware('can:manageDeploymentConfig')
            ->name('staffing.administration');

        Route::get('/integrations', [IntegrationConsoleController::class, 'index'])
            ->middleware('can:viewIntegrations')
            ->name('integrations');

        Route::put('/admin/active-scope', [AdminScopeController::class, 'update'])
            ->middleware('throttle:30,1')
            ->name('admin.active-scope.update');
        Route::delete('/admin/active-scope', [AdminScopeController::class, 'destroy'])
            ->middleware('throttle:30,1')
            ->name('admin.active-scope.destroy');

        // Authorized legacy bookmarks preserve their original functional target.
        Route::get('/deployment', fn () => redirect()->route('admin.enterprise-setup'))
            ->middleware('can:viewDeploymentConsole')
            ->name('deployment');
        Route::get('/deployment/staffing', fn () => redirect()->route('staffing.administration'))
            ->middleware('can:manageDeploymentConfig')
            ->name('deployment.staffing');

        // Operations Console — agent governance + executive brief
        Route::get('/ops/agent-inbox', [OpsConsoleController::class, 'agentInbox'])->name('ops.agent-inbox');
        Route::get('/ops/executive-brief', [OpsConsoleController::class, 'executiveBrief'])->name('ops.executive-brief');

        // Transport Routes
        Route::prefix('transport')->name('transport.')->group(function () {
            Route::get('/requests', [TransportDashboardController::class, 'requests'])->name('requests');
            Route::get('/dispatch', [TransportDashboardController::class, 'dispatch'])->name('dispatch');
            Route::get('/inpatient', [TransportDashboardController::class, 'inpatient'])->name('inpatient');
            Route::get('/transfers', [TransportDashboardController::class, 'transfers'])->name('transfers');
            Route::get('/discharge', [TransportDashboardController::class, 'discharge'])->name('discharge');
            Route::get('/ems', [TransportDashboardController::class, 'ems'])->name('ems');
            Route::get('/care-transitions', [TransportDashboardController::class, 'careTransitions'])->name('care-transitions');
            Route::get('/resources', [TransportDashboardController::class, 'resources'])->name('resources');
            Route::get('/analytics', [TransportDashboardController::class, 'analytics'])->name('analytics');
            Route::get('/settings/integrations', fn () => redirect()->route('integrations'))
                ->middleware('can:viewIntegrations')
                ->name('settings.integrations');
        });

        // Home Hospital — acute Hospital-at-Home virtual ward workspace
        // (ACUM-PRD-HAH-001; docs/home-hospital/). Gated by
        // HOME_HOSPITAL_ENABLED (404 when off, nav hidden via features prop).
        Route::prefix('home')->name('home.')
            ->middleware(EnsureHomeHospitalEnabled::class)
            ->group(function () {
                Route::get('/command', [HomeDashboardController::class, 'command'])->name('command');
                Route::get('/census', [HomeDashboardController::class, 'census'])->name('census');
                Route::get('/referrals', [HomeDashboardController::class, 'referrals'])->name('referrals');
                Route::get('/transitions', [HomeDashboardController::class, 'transitions'])->name('transitions');
                Route::get('/logistics', [HomeDashboardController::class, 'logistics'])->name('logistics');
            });

        // Design Routes
        Route::prefix('design')->name('design.')->group(function () {
            Route::get('/components', [DesignController::class, 'components'])->name('components');
            Route::get('/cards', [DesignController::class, 'cards'])->name('cards');
            Route::get('/ui-components', function () {
                return Inertia::render('Examples/ComponentsDemo');
            })->name('ui-components');

            Route::get('/simple-test', function () {
                return Inertia::render('Examples/SimpleTest');
            })->name('simple-test');
        });

        // Profile Routes
        Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
        Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
        Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

        // Zephyrus-native administration. Integration and operational ledgers
        // remain on their existing, separately gated surfaces.
        Route::middleware('can:viewAdministration')->group(function () {
            Route::get('/admin', AdminDashboardController::class)->name('admin.dashboard');
            Route::get('/admin/auth-providers', [AuthProviderController::class, 'index'])
                ->middleware('can:viewIdentity')
                ->name('admin.auth-providers.index');
            Route::get('/admin/roles-capabilities', AuthorizationCatalogController::class)
                ->middleware('can:viewAuthorization')
                ->name('admin.roles-capabilities.index');
            Route::get('/admin/system-health', [SystemHealthController::class, 'index'])
                ->middleware('can:viewSystemHealth')
                ->name('admin.system-health.index');
            Route::get('/admin/data-protection', DataProtectionController::class)
                ->middleware('can:viewIntegrations')
                ->name('admin.data-protection.index');
            Route::post('/admin/system-health/diagnostics', [SystemHealthController::class, 'diagnostics'])
                ->middleware(['can:runDiagnostics', 'throttle:6,1'])
                ->name('admin.system-health.diagnostics');
            Route::post('/admin/system-health/{component}/acknowledge', [SystemHealthController::class, 'acknowledge'])
                ->middleware(['can:runDiagnostics', 'throttle:30,1'])
                ->where('component', '[a-z][a-z0-9_]{0,79}')
                ->name('admin.system-health.acknowledge');
            Route::get('/admin/system-health/{component}', [SystemHealthController::class, 'show'])
                ->middleware('can:viewSystemHealth')
                ->where('component', '[a-z][a-z0-9_]{0,79}')
                ->name('admin.system-health.show');
            Route::resource('users', UserController::class)->except('show');
            // ADM-IAM: bulk deactivation is previewed, then executed as one
            // rollback-safe transaction; per-member audit inside the commit.
            Route::post('/users/bulk-deactivation/preview', [UserBulkLifecycleController::class, 'preview'])
                ->middleware(['can:manageIdentity', 'throttle:12,1'])
                ->name('users.bulk-deactivation.preview');
            Route::post('/users/bulk-deactivation', [UserBulkLifecycleController::class, 'execute'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.bulk-deactivation.execute');
            Route::post('/users/{user}/revoke-access', [UserBulkLifecycleController::class, 'revokeAccess'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.revoke-access');
            // ADM-IAM: effective-dated org/facility scopes (manageIdentity) and
            // direct capability grants (managePrivileges); step-up enforced in
            // the controllers, audits appended inside the mutations.
            Route::post('/users/{user}/access-scopes', [UserAccessAssignmentController::class, 'storeScope'])
                ->middleware(['can:manageIdentity', 'throttle:12,1'])
                ->name('users.access-scopes.store');
            Route::post('/users/{user}/access-scopes/{scope}/revoke', [UserAccessAssignmentController::class, 'revokeScope'])
                ->middleware(['can:manageIdentity', 'throttle:12,1'])
                ->name('users.access-scopes.revoke');
            Route::post('/users/{user}/capabilities', [UserAccessAssignmentController::class, 'storeCapability'])
                ->middleware(['can:managePrivileges', 'throttle:12,1'])
                ->name('users.capabilities.store');
            Route::post('/users/{user}/capabilities/revoke', [UserAccessAssignmentController::class, 'revokeCapability'])
                ->middleware(['can:managePrivileges', 'throttle:12,1'])
                ->name('users.capabilities.revoke');
            Route::post('/users/{user}/external-identities/{identity}/unlink', [ExternalIdentityController::class, 'unlink'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.external-identities.unlink');
            Route::post('/users/{user}/external-identities/{identity}/relink', [ExternalIdentityController::class, 'relink'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.external-identities.relink');
            Route::post('/users/{user}/identity-purge-requests', [IdentityPurgeController::class, 'store'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.identity-purge-requests.store');
            Route::post('/admin/identity-purge-requests/{changeRequestUuid}/decision', [IdentityPurgeController::class, 'decide'])
                ->middleware(['can:managePrivileges', 'throttle:6,1'])
                ->name('admin.identity-purge-requests.decision');
            Route::post('/users/{user}/identity-purge-requests/{changeRequestUuid}/execute', [IdentityPurgeController::class, 'execute'])
                ->middleware(['can:manageIdentity', 'throttle:6,1'])
                ->name('users.identity-purge-requests.execute');

            Route::get('/admin/user-audit', [UserAuditController::class, 'index'])
                ->middleware('can:viewUserAudit')
                ->name('admin.user-audit.index');

            Route::controller(AccessReviewController::class)
                ->prefix('/admin/access-reviews')
                ->name('admin.access-reviews.')
                ->middleware('can:viewAccessReviews')
                ->group(function (): void {
                    Route::get('/', 'index')->name('index');
                    Route::post('/', 'store')->middleware('can:manageAccessReviews')->name('store');
                    Route::post('/{campaign}/items/{item}/decision', 'decide')
                        ->middleware('can:manageAccessReviews')->name('decide');
                    Route::post('/{campaign}/complete', 'complete')
                        ->middleware('can:manageAccessReviews')->name('complete');
                    Route::post('/{campaign}/cancel', 'cancel')
                        ->middleware('can:manageAccessReviews')->name('cancel');
                    Route::get('/{campaign}/evidence.json', 'evidenceJson')->name('evidence.json');
                    Route::get('/{campaign}/evidence.csv', 'evidenceCsv')->name('evidence.csv');
                });

        });

        // ADM-POLICY — versioned, dual-controlled Cockpit threshold policy.
        // Reads require viewCockpitPolicy; every mutation is a governed change
        // (request → independent decision → execution) with step-up enforced
        // inside GovernedChangeService, throttled here.
        Route::get('/admin/cockpit/thresholds', [CockpitPolicyController::class, 'index'])
            ->middleware('can:viewCockpitPolicy')
            ->name('admin.cockpit.thresholds');
        Route::post('/admin/cockpit/thresholds/{metricKey}/preview', [CockpitPolicyController::class, 'preview'])
            ->middleware(['can:manageCockpitPolicy', 'throttle:30,1'])
            ->where('metricKey', '[A-Za-z0-9_.:-]{1,160}')
            ->name('admin.cockpit.thresholds.preview');
        Route::post('/admin/cockpit/thresholds/{metricKey}/changes', [CockpitPolicyController::class, 'store'])
            ->middleware(['can:manageCockpitPolicy', 'throttle:12,1'])
            ->where('metricKey', '[A-Za-z0-9_.:-]{1,160}')
            ->name('admin.cockpit.thresholds.changes.store');
        Route::post('/admin/cockpit/threshold-changes/{changeRequestUuid}/decision', [CockpitPolicyController::class, 'decide'])
            ->middleware(['can:manageCockpitPolicy', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.cockpit.thresholds.changes.decide');
        Route::post('/admin/cockpit/threshold-changes/{changeRequestUuid}/apply', [CockpitPolicyController::class, 'apply'])
            ->middleware(['can:manageCockpitPolicy', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.cockpit.thresholds.changes.apply');

        // ADM-POLICY — Zephyrus/Eddy AI provider governance. Same governed
        // contract as thresholds; the dry-run simulator is read-capability
        // gated, throttled, and never accepts prompt or patient content.
        Route::get('/admin/ai-providers', [AiProviderPolicyController::class, 'index'])
            ->middleware('can:viewAiGovernance')
            ->name('admin.ai-providers.index');
        Route::post('/admin/ai-providers/simulate', [AiProviderPolicyController::class, 'simulate'])
            ->middleware(['can:viewAiGovernance', 'throttle:30,1'])
            ->name('admin.ai-providers.simulate');
        Route::post('/admin/ai-providers/preview', [AiProviderPolicyController::class, 'preview'])
            ->middleware(['can:manageAiGovernance', 'throttle:30,1'])
            ->name('admin.ai-providers.preview');
        Route::post('/admin/ai-providers/changes', [AiProviderPolicyController::class, 'store'])
            ->middleware(['can:manageAiGovernance', 'throttle:12,1'])
            ->name('admin.ai-providers.changes.store');
        Route::post('/admin/ai-providers/changes/{changeRequestUuid}/decision', [AiProviderPolicyController::class, 'decide'])
            ->middleware(['can:manageAiGovernance', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.ai-providers.changes.decide');
        Route::post('/admin/ai-providers/changes/{changeRequestUuid}/apply', [AiProviderPolicyController::class, 'apply'])
            ->middleware(['can:manageAiGovernance', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.ai-providers.changes.apply');

        // ENT-REG — governed enterprise registry import. Preview is read-gated
        // (viewEnterpriseSetup); commit request/decision/apply are governed changes
        // (request → independent decision → exact-hash execution) with step-up
        // enforced inside GovernedChangeService, throttled here. The per-source
        // required-topology declaration feeds the source-activation readiness gate.
        // These are NOT under api/admin/integrations, so the admin-scope boundary
        // inventory is unchanged: enterprise topology is cross-tenant, gated by
        // capability rather than per-source admin scope.
        Route::post('/admin/enterprise/import/preview', [EnterpriseRegistryController::class, 'preview'])
            ->middleware(['can:viewDeploymentConsole', 'throttle:30,1'])
            ->name('admin.enterprise.import.preview');
        Route::post('/admin/enterprise/import/changes', [EnterpriseRegistryController::class, 'store'])
            ->middleware(['can:manageDeploymentConfig', 'throttle:12,1'])
            ->name('admin.enterprise.import.changes.store');
        Route::post('/admin/enterprise/import/changes/{changeRequestUuid}/decision', [EnterpriseRegistryController::class, 'decide'])
            ->middleware(['can:manageDeploymentConfig', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.enterprise.import.changes.decide');
        Route::post('/admin/enterprise/import/changes/{changeRequestUuid}/apply', [EnterpriseRegistryController::class, 'apply'])
            ->middleware(['can:manageDeploymentConfig', 'throttle:12,1'])
            ->where('changeRequestUuid', '[0-9a-fA-F-]{36}')
            ->name('admin.enterprise.import.changes.apply');
        Route::put('/admin/enterprise/sources/{source}/required-topology', [EnterpriseRegistryController::class, 'declareSourceTopology'])
            ->middleware(['can:manageDeploymentConfig', 'throttle:12,1'])
            ->whereNumber('source')
            ->name('admin.enterprise.sources.required-topology');

        // User Preferences Route - Using GET with URL parameters
        Route::get('/set-preference/{workflow}', [DashboardController::class, 'setPreference'])
            ->name('user.set-preference')
            ->where('workflow', 'superuser|rtdc|perioperative|emergency|improvement|transport');
    });

require __DIR__.'/auth.php';
