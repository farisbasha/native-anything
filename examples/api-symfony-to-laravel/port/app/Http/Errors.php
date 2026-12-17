<?php

namespace App\Http;

use Illuminate\Foundation\Configuration\Exceptions;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * Error pages as the original renders them in production (templates/bundles/TwigBundle/Exception/): error403, error404 and
 * error500 by status, error.html.twig for any other status; HTTP exceptions keep their headers (Allow on a 405).
 */
final class Errors
{
    public static function register(Exceptions $exceptions): void
    {
        $exceptions->dontReport([\TypeError::class]);
        $exceptions->render(function (\Throwable $e, $request) {
            $status = $e instanceof HttpExceptionInterface ? $e->getStatusCode() : 500;
            if ($e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException) {
                $status = 404;
            }
            $headers = $e instanceof HttpExceptionInterface ? $e->getHeaders() : [];
            $ctx = \App\Support\Context::get();
            $ctx->hasPreviousSession = $ctx->hasPreviousSession || '' !== (string) $request->cookies->get('PHPSESSID');
            if (! $ctx->route) {
                app()->setLocale(config('app.locale'));
            }
            // the error page is rendered in a sub-request of the original: it has no current route (language links go to
            // the blog index, no menu item is active)
            if (! $ctx->route) {
                $ctx->controllerRan = false;
            }
            $ctx->route = null;
            $view = in_array($status, [403, 404, 500], true) ? "errors.{$status}" : 'errors.error';
            try {
                $response = response()->view($view, ['status_code' => $status], $status, $headers + ['Content-Type' => 'text/html; charset=UTF-8']);
                // observed on the original: a 405 answer is private (max-age=0, must-revalidate) while a 404 from routing is not
                if (405 === $status) {
                    $response->setPrivate();
                    $response->setMaxAge(0);
                    $response->headers->addCacheControlDirective('must-revalidate');
                }

                return $response;
            } catch (\Throwable $inner) {
                report($inner);

                return response('Internal Server Error', 500);
            }
        });
    }
}
