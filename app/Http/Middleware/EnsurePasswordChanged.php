<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server-side enforcement of temporary-password rotation (`must_change_password`).
 *
 * The frontend modal is a UX convenience only and cannot protect direct API or
 * non-layout routes. Any authenticated staff web/session request with
 * `must_change_password = true` is refused except for the password-change,
 * logout, and health endpoints.
 */
class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || ! (bool) ($user->must_change_password ?? false)) {
            return $next($request);
        }

        // Mobile bearer tokens handle forced password rotation via narrow
        // `password:change` Sanctum token abilities on /api/auth/change-password.
        if ($request->bearerToken() !== null) {
            return $next($request);
        }

        if ($request->routeIs(
            'password.change',
            'password.change.update',
            'logout',
        ) || $request->is('change-password', 'logout', 'up', 'up/*', 'api/health')) {
            return $next($request);
        }

        if ($request->expectsJson() || $request->is('api/*')) {
            return response()->json([
                'error' => [
                    'code' => 'password_change_required',
                    'message' => 'You must change your temporary password before continuing.',
                    'redirect_url' => route('password.change'),
                ],
            ], 403);
        }

        return redirect()->route('password.change');
    }
}
