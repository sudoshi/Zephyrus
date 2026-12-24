# AGENTS.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

Zephyrus is a healthcare operations platform for hospital management — covering Emergency Department, Real-Time Demand & Capacity (RTDC), Perioperative, Inpatient Patient Safety & Nursing Operations, EVS Bed Turnover, Home Hospital, and Process Improvement workflows. It is built with **Laravel 12** (PHP 8.2+) on the backend and **React 18 with Inertia.js 2** on the frontend, using a PostgreSQL database.

## Build and Development Commands

### Install dependencies
```
composer install
npm install
```

### Run development servers
```
# Start both Laravel (port 8001) and Vite (port 5176):
./start-dev.sh

# Stop both:
./stop-dev.sh

# Or run them individually:
php artisan serve --port=8001   # Laravel on :8001
npm run dev                     # Vite HMR on :5176

# Or use composer's concurrent dev script:
composer run dev           # Runs serve + queue + pail + vite concurrently
```

### Build for production
```
npm run build
```

### Clear Laravel caches
```
./clear-cache.sh
# or individually:
php artisan cache:clear && php artisan config:clear && php artisan route:clear && php artisan view:clear
```

### Run tests
```
php artisan test                          # All tests
php artisan test --testsuite=Unit         # Unit tests only
php artisan test --testsuite=Feature      # Feature tests only
php artisan test --filter=TestClassName   # Single test class
```

### Linting
```
./vendor/bin/pint          # PHP code style (Laravel Pint)
```

### Database
```
php artisan migrate                       # Run migrations
php artisan migrate:rollback              # Rollback last batch
```

Database schema SQL lives in `db/schemas/` (separate from Laravel migrations in `database/migrations/`). The DB uses a multi-schema design: `raw` → `stg` → `prod` → `star`, plus `fhir`. The Laravel app reads from the `prod` schema (configured via `search_path` in `config/database.php`).

## Architecture

### Backend (Laravel + Inertia)

The backend serves as a thin layer that passes data to React via Inertia.js — there are no Blade-rendered views for the main app. Controllers render pages with `Inertia::render('PageName', $props)`.

**Controller organization by domain:**
- `Http/Controllers/Analytics/` — Perioperative analytics (block utilization, OR utilization, turnover times, etc.)
- `Http/Controllers/Operations/` — Room status, block schedule, case management
- `Http/Controllers/Predictions/` — Demand analysis, resource planning, utilization forecast
- `Http/Controllers/Api/` — JSON API endpoints for AJAX data fetching (cases, blocks, analytics, reference data)
- `EDDashboardController` — All Emergency Department pages
- `RTDCDashboardController` — All RTDC pages
- `DashboardController` — Workflow dashboards + Improvement pages
- `ProcessAnalysisController` — Process mining / analysis

**Routes:**
- `routes/web.php` — Main Inertia page routes protected by session authentication, CSRF verification, `EnsureSessionIsCurrent`, `EnsurePasswordChanged`, and capability middleware (`can:*`)
- `routes/api.php` — JSON API endpoints under `/api/` (staff web session, Hummingbird mobile BFF `/api/mobile/v1`)
- `routes/patient.php` — Separate Nightingale patient-realm API (`/api/patient/v1`)
- `routes/auth.php` — Authentication routes (Laravel Breeze + OIDC SSO)

**Authentication:** All operational routes require authenticated sessions or scoped Sanctum bearer tokens (never auto-login in production). Role/capability governance is defined canonically in `App\Authorization\Capability` and `config/authorization.php`. Accounts flagged `must_change_password` are enforced server-side by `EnsurePasswordChanged`.

**Models** map to the `prod` PostgreSQL schema. Key models: `ORCase`, `ORLog`, `Room`, `Provider`, `BlockTemplate`, `BlockUtilization`, `CaseMetrics`, `CaseTiming`, `Location`, `User`. Reference data models live under `Models/Reference/`.

### Frontend (React + Inertia + HeroUI + Tailwind)

**Entry point:** `resources/js/app.tsx` — bootstraps Inertia with the `Providers` wrapper.

**Provider hierarchy** (in `Providers/HeroUIProvider.tsx`):
`QueryClientProvider` → `HeroUIProvider`

**Theme:** `useDarkMode` from `hooks/useDarkMode.ts` is the shared preference (`localStorage.darkMode`, dark by default). `DashboardLayout` provides the same value through `Contexts/DarkModeContext.tsx`.

**Data:** Pages receive an Inertia payload from a domain service and refresh through TanStack Query or a partial reload. Do not default a prop to mock data: a missing payload shows `OperationalDataError`, an unrecorded field reads "Not recorded". Demo mode (`DEMO_MODE`) may fill unrecorded fields only when the payload names them in `simulatedFields` and the page shows `SimulatedFieldsNote`. Never simulate a patient's name, vital signs or diagnosis.

**Page organization mirrors the workflows** (under `resources/js/Pages/`):
- `Home/` — Home Hospital virtual ward & RPM command workspace
- `Safety/` — Inpatient Harm Prevention, NEWS2/SEP-1 Deterioration, I-PASS & HRO Huddles, HRO Ledger & CMS PSSM, Health Equity & SDOH, Discharge-Clock & Nightingale Family Safety Bridge
- `Evs/` — EVS & Infection-Control Bed Turnover workspace
- `Dashboard/` — Executive Operations Cockpit (`/dashboard`)
- `Analytics/` — Perioperative & operational analytics pages
- `RTDC/` — RTDC analytics, operations, predictions
- `Improvement/` — Bottlenecks, root cause, process analysis, PDSA cycles
- `Operations/` — Room status, block schedule, cases
- `Predictions/` — Forecast, demand, resource planning

**Layout:** `AuthenticatedLayout` wraps all authenticated pages with `TopNavigation` and dark mode support (dark mode is on by default).

**Component libraries:**
- HeroUI (`@heroui/react`) — Primary UI component library
- Flowbite React — Additional UI components
- Nivo (`@nivo/*`) — Charts (bar, line, pie, heatmap, radar, calendar, circle-packing)
- Recharts — Additional charting
- ReactFlow — Process flow diagrams (used in Process Analysis)
- Lucide React — Icons
- Framer Motion — Animations

**Path alias:** `@` maps to `resources/js/` (configured in `vite.config.js`).

**Styling:** Tailwind CSS with a healthcare-specific theme extension in `tailwind.config.js`. Uses dark mode class strategy. All pages support dark/light mode.

### Deployment

Production deployment is manual-only. GitHub Actions is for CI and must not deploy to production.

Manual deployment from a clean, synchronized local `main` checkout:
`./deploy.sh --check` followed by `./deploy.sh`. The canonical script verifies
exact-commit CI, connects to `smudoshi@zephyrus.acumenus.net`, fast-forwards the
canonical production checkout, builds an immutable release, rsyncs it to
`/var/www/Zephyrus/`, clears Laravel caches, restarts services, and verifies the
Zephyrus vhost.

Production migrations are separate and path-scoped:
`./deploy.sh --migrate --path database/migrations/<file.php>`. The command
previews only the named paths and creates and verifies a full logical backup
before migration. Never use blanket `migrate --force` in the deploy path.

Do not use automated GitHub Actions deploy jobs, ad hoc SSH command blocks, direct production `git pull`, or alternate deploy scripts as application deployment mechanisms.

## Key Patterns

- New pages: Create a React component in `Pages/`, add an Inertia route in `routes/web.php`, and create a controller method that calls `Inertia::render()`.
- New API endpoints: Add to `routes/api.php` with a controller in `Http/Controllers/Api/`.
- Gate a navigation leaf with the capability and feature its route checks. After changing `navigationConfig.ts`, run `npx vitest run tests/js/config/navigationDestinations.test.ts -u`; `NavigationRouteParityTest` then compares the menu with the server for every role.
- Navigation: `resources/js/config/navigationConfig.ts` is the single source for the desktop section menu, mobile drawer, command palette, and active route ownership. Do not create a parallel workflow navigation list.
- Documentation: `docs/` is organized by kind — `product/`, `architecture/`, `plans/`, `devlog/`, `audits/`, `guides/`, `operations/` (runbooks), `evidence/`, plus per-surface folders (`hummingbird/`, `home-hospital/`). See [docs/README.md](docs/README.md) for the map and filing rules before adding a doc; an initiative plan in `docs/plans/` pairs with its execution log in `docs/devlog/`.
