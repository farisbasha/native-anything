<?php

use App\Ci\CiExit;
use App\Http\Middleware\CodeIgniterRequest;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // The original runs no input trimming, no Laravel session, cookie encryption or CSRF middleware: its session and
        // CSRF protection are CodeIgniter's, ported in App\Ci and run by this one global middleware.
        $middleware->use([CodeIgniterRequest::class]);
        $middleware->group('web', []);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontReport([CiExit::class]);
        $exceptions->render(fn (CiExit $e) => $e->response);
        // an unknown controller or method: CodeIgniter's show_404()
        $exceptions->render(fn (NotFoundHttpException $e) => CiExit::notFound()->response);
        $exceptions->render(fn (MethodNotAllowedHttpException $e) => CiExit::notFound()->response);
        // any other error: the 500 status and no page, as PHP answers a fatal error with display_errors off
        $exceptions->render(fn (Throwable $e) => App\Ci\CiResponse::make('', 500));
    })->create();
