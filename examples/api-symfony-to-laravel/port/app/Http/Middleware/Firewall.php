<?php

namespace App\Http\Middleware;

use App\Security\Csrf;
use App\Security\Security;
use App\Support\Context;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Access control of the original's controllers, applied AFTER route model binding, as Symfony checks #[IsGranted] after the
 * arguments are resolved: an unknown post is a 404 even for a visitor who is not signed in.
 * Route defaults name the checks: `granted` (a role or IS_AUTHENTICATED), `granted_subject` (`edit`/`delete` with the `post`
 * parameter). A visitor who is not signed in is sent to the sign-in page (302, absolute URL), and the URL they wanted is saved
 * for GET requests; a signed-in user without the right gets the 403 page.
 */
class Firewall
{
    public function handle(Request $request, Closure $next): Response
    {
        $route = $request->route();
        $checks = array_filter([$route?->defaults['granted'] ?? null, $route?->defaults['granted_too'] ?? null]);
        foreach ($checks as $attribute) {
            if (! $this->allows($request, $attribute)) {
                if (! Security::user()) {
                    return $this->entryPoint($request);
                }
                throw new AccessDeniedHttpException($route->defaults['granted_message'] ?? 'Access Denied.');
            }
        }

        $response = $next($request);
        Security::finish($response);
        Csrf::onResponse($request, $response);

        return $response;
    }

    private function allows(Request $request, string $attribute): bool
    {
        if (str_contains($attribute, '@')) {
            [$attr, $param] = explode('@', $attribute, 2);

            return Security::isGranted($attr, $request->route($param));
        }

        return Security::isGranted($attribute);
    }

    private function entryPoint(Request $request): Response
    {
        Context::get()->sessionUsed = true;
        if ($request->isMethodSafe() && ! $request->ajax()) {
            Security::saveTargetPath($request, $request->getUri());
        }

        return new RedirectResponse(url_abs('security_login'));
    }
}
