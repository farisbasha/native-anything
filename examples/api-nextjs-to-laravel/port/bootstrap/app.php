<?php

use App\Support\InvalidSession;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(web: __DIR__.'/../routes/web.php', commands: __DIR__.'/../routes/console.php')
    ->withMiddleware(function (Middleware $middleware): void {
        // The original keeps no server session, sets no CSRF cookie and does not encrypt its `session` cookie:
        // none of Laravel's default web middleware is used. Routes name their own middleware (routes/web.php).
        $middleware->group('web', []);
        $middleware->prepend(\App\Http\Middleware\NextCacheControl::class);
        $middleware->prepend(\App\Http\Middleware\NoContentType::class);
        // nor Laravel's CORS answer (Access-Control-Allow-Origin on /api): the original has no CORS handling
        $middleware->remove(\Illuminate\Http\Middleware\HandleCors::class);
        // nor input rewriting: the original's Zod schemas see the form as sent ("" stays "", spaces stay)
        $middleware->remove(\Illuminate\Foundation\Http\Middleware\ConvertEmptyStringsToNull::class);
        $middleware->remove(\Illuminate\Foundation\Http\Middleware\TrimStrings::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // An error the original does not catch is a 500 with an empty body and no content type.
        $exceptions->render(function (\Throwable $e) {
            if ($e instanceof HttpExceptionInterface && $e->getStatusCode() !== 500) {
                return null;
            }
            if ($e instanceof InvalidSession || $e instanceof HttpExceptionInterface || ! config('app.debug')) {
                return \App\Support\Untyped::error();
            }

            return null;
        });
    })->create();
