<?php

namespace App\Http\Middleware;

use App\Support\Context;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The `{_locale}` route parameter sets the locale (Symfony's LocaleListener does this from the `_locale` attribute), and the
 * matched route is recorded for the templates (`app.current_route`, `app.current_route_parameters`).
 * On "/" only, a visitor whose browser prefers another enabled language is redirected to the homepage in that language,
 * unless they came from this site (src/EventSubscriber/RedirectToPreferredLocaleSubscriber.php).
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $route = $request->route();
        $ctx = Context::get();
        $ctx->route = 'homepage_default' === $route?->getName() ? 'homepage' : $route?->getName();
        // a matched route reaches Symfony's firewall; a routing error (404, 405) is answered before it
        $ctx->firewallRan = null !== $route;
        // the path parameters only (Symfony's _route_params also has the defaults, which path generation drops again)
        $params = $route ? array_filter(array_intersect_key($route->originalParameters(), array_flip($route->parameterNames())), fn ($v) => null !== $v) : [];
        $locale = $params['_locale'] ?? ($route?->defaults['_locale'] ?? config('app.locale'));
        $ctx->routeParams = ['_locale' => $locale] + $params;
        app()->setLocale($locale);
        \Locale::setDefault($locale);

        if ('/' === $request->getPathInfo()) {
            $referer = $request->headers->get('referer');
            if (null === $referer || ! str_starts_with(strtolower($referer), strtolower($request->getSchemeAndHttpHost()))) {
                $enabled = array_values(array_unique(['en', ...config('demo.locales')]));
                $preferred = $request->getPreferredLanguage($enabled);
                if ($preferred !== 'en') {
                    return new \Symfony\Component\HttpFoundation\RedirectResponse(path('homepage', ['_locale' => $preferred]));
                }
            }
        }

        return $next($request);
    }
}
