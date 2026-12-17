<?php

use App\Http\Middleware\CacheHeaders;
use App\Http\Middleware\Firewall;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\SymfonySession;
use App\Http\Errors;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // The original runs no cookie encryption and no Laravel CSRF middleware: its session cookie is a plain id and its CSRF
        // protection is Symfony's stateless same-origin check, ported in App\Security\Csrf. The "web" group is replaced as a whole.
        $middleware->group('web', [
            CacheHeaders::class,
            SymfonySession::class,
            SetLocale::class,
            \Illuminate\Routing\Middleware\SubstituteBindings::class,
            Firewall::class,
        ]);
    })
    // listeners are registered in AppServiceProvider; discovery would register NotifyPostAuthor a second time (two mails)
    ->withEvents(discover: false)
    ->withExceptions(function (Exceptions $exceptions): void {
        Errors::register($exceptions);
    })->create();
