# Authentication Setup Guide

## Overview

Zephyrus now requires proper authentication. The auto-login bypass has been removed to ensure proper security in production.

## Changes Made

### Root Route Behavior
- **Before**: Automatically logged in as admin and redirected to dashboard
- **After**: Redirects to login page if not authenticated, or to dashboard if already logged in

### Protected Routes
All application routes now require authentication via the `auth` middleware:
- Dashboard routes (`/dashboard`, `/dashboard/rtdc`, etc.)
- Analytics routes (`/analytics/*`)
- Operations routes (`/operations/*`)
- Predictions routes (`/predictions/*`)
- RTDC routes (`/rtdc/*`)
- ED routes (`/ed/*`)
- Improvement routes (`/improvement/*`)

### Login Page
A modernized login page is available at `/login` with:
- Clean, professional UI using HeroUI components
- Password visibility toggle
- Remember me functionality
- Dark mode support
- Demo credentials display

## Default User Accounts

Run the seeder to create default users:

```bash
php artisan db:seed --class=UserSeeder
```

### Available Accounts

| Username | Password | Name | Workflow Preference | Description |
|----------|----------|------|---------------------|-------------|
| `admin` | `password` | Administrator | Superuser | System administrator |
| `sanjay` | `sanjay` | Sanjay | Perioperative | Perioperative workflow user |
| `acumenus` | `acumenus` | Acumenus | Superuser | Superuser access |
| `kartheek` | `kartheek` | Kartheek | RTDC | RTDC workflow user |
| `hakan` | `hakan` | Hakan | Improvement | Improvement workflow user |

## Local Development Setup

### First Time Setup

1. **Run migrations** (if not already done):
   ```bash
   php artisan migrate
   ```

2. **Seed the database** with default users:
   ```bash
   php artisan db:seed --class=UserSeeder
   ```

3. **Access the application**:
   - Visit http://localhost:8001
   - You'll be redirected to the login page
   - Use any of the default credentials above

### Creating Additional Users

You can create additional users via:

1. **Laravel Tinker**:
   ```bash
   php artisan tinker
   ```
   ```php
   User::create([
       'name' => 'John Doe',
       'email' => 'john@example.com',
       'username' => 'johndoe',
       'password' => bcrypt('yourpassword'),
       'workflow_preference' => 'perioperative'
   ]);
   ```

2. **Database Seeder**: Add to `database/seeders/UserSeeder.php`

3. **Registration Page**: Visit `/register` (if enabled)

## Production Deployment

### Important Security Notes

⚠️ **Before deploying to production:**

1. **Change default passwords** for all seeded accounts
2. **Re-enable CSRF protection** on routes (currently disabled for development)
3. **Review user seeder** - consider disabling auto-seeding in production
4. **Set strong APP_KEY** in `.env`
5. **Use HTTPS** for all production traffic
6. **Enable session security** settings in `config/session.php`

### Production Environment Variables

Ensure these are properly set in production `.env`:

```env
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:YOUR_PRODUCTION_KEY_HERE

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_SECURE_COOKIE=true
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=strict
```

### CSRF Protection & Forced Password Rotation

CSRF validation (`ValidateCsrfToken`) is active on staff web and session-backed routes. Server-side session integrity (`EnsureSessionIsCurrent`) and temporary-password rotation (`EnsurePasswordChanged`) are enforced on every authenticated request; accounts with `must_change_password = true` are restricted to password-change and logout endpoints until rotation completes.

## API & Mobile Authentication

- **Staff Web SPA:** Session cookie authentication with CSRF protection and capability checks (`App\Authorization\Capability` + `config/authorization.php`).
- **Hummingbird Staff Mobile BFF (`/api/mobile/v1/*`):** Laravel Sanctum bearer tokens with explicit `mobile:*` abilities and token-session revocation tracking.
- **Nightingale Patient API (`/api/patient/v1/*`):** Isolated `patient_experience.principals` realm (`patient.realm` middleware) with `patient:access` / `patient:refresh` Sanctum tokens and per-encounter access grants.
- **Internal Sidecars (`eddy/`, `arena/`):** Optional constant-time `X-Internal-Service-Token` authentication (`EDDY_SHARED_SECRET`, `ARENA_INTERNAL_SERVICE_TOKEN`).

## Related Files

- `routes/web.php` - Route definitions with auth middleware
- `routes/auth.php` - Authentication routes (login, register, password reset)
- `app/Http/Middleware/HandleInertiaRequests.php` - Shares auth data with frontend
- `database/seeders/UserSeeder.php` - Creates default users
- `resources/js/Pages/Auth/Login.jsx` - Login page component
- `resources/js/Layouts/GuestLayout.jsx` - Layout for authentication pages

## Support

For issues or questions:
- Check [docs/README.md](docs/README.md) for the documentation map (the pre-2.0 platform snapshot is archived at [docs/archive/PLATFORM-TECHNICAL-REFERENCE-2026-02-28.md](docs/archive/PLATFORM-TECHNICAL-REFERENCE-2026-02-28.md))
- Review Laravel Breeze documentation
- Consult the Inertia.js authentication guide

---

**Last Updated**: December 24, 2026  
**Version**: 2.0
