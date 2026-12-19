<?php

// The application: one catch-all route without the `web` middleware group (no session, no cookies, no CSRF: WordPress sets no
// cookie on a visitor's request, rule http.03), and one global middleware for the headers WordPress sends (http.01, http.02).
// GPL-2.0-or-later, see LICENSE.

use App\Http\Middleware\WordPressHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        using: function (): void {
            Route::group([], base_path('routes/site.php'));
        },
        commands: __DIR__.'/../routes/console.php',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Laravel's global defaults change requests (TrimStrings, ConvertEmptyStringsToNull: `?s=` must stay an empty search)
        // or answer for paths WordPress answers itself; the site needs none of them.
        $middleware->use([WordPressHeaders::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
