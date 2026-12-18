---
when: phase=port|fix, area=http
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Headers and error pages

| id | Symfony | Laravel | Why |
|---|---|---|---|
| http.01 | pages `text/html; charset=UTF-8`, redirects `charset=utf-8` | set `UTF-8` on non-redirect HTML responses (`../../../examples/api-symfony-to-laravel/port/app/Http/Middleware/CacheHeaders.php`) | Laravel's views answer `utf-8`: 100 responses differed (log 2). |
| http.02 | `#[Cache(smaxage: 10)]` | `setPublic()`, `setSharedMaxAge(10)` on the same Symfony header bag | The header string is computed by the same class once the same methods are called. |
| http.03 | reading the security token or the session on a request that reached the firewall makes the response `max-age=0, must-revalidate, private` | mark "session used" where the original reads them (templates' `is_granted`, flashes, CSRF session tokens, sign-in, access checks), not in a controller's plain user lookup | The homepage and the RSS feed stay cacheable; pages with the menu do not. |
| http.04 | a routing error (404, 405) is answered before the firewall | no session middleware there; still show the flash block when the request has a session cookie | A 405 page with a cookie had `<div class="messages">` (log 12). |
| http.05 | a 405 answer is private | `setPrivate()`, `setMaxAge(0)`, `must-revalidate` on 405 | Observed on the original, unlike its routing 404s. |
| http.06 | error pages render in a sub-request: no current route; no controller when the error came before one | render error views with no current route (language links to the blog list) and without controller source for routing, logout and listener errors | 9 error pages differed (log 9). |
| http.07 | `error403`, `error404`, `error500`, else `error.html.twig` | `resources/views/errors/{403,404,500,error}` from one exception renderer (`../../../examples/api-symfony-to-laravel/port/app/Http/Errors.php`) | A 400 and a 405 use the generic page. |
| http.08 | `AbstractSessionListener::onKernelResponse` with auto cache control (symfony/http-kernel 7): when the session was used it sets `Expires` to now plus the max age (0, also when the response is public with `s-maxage`), then `private`, `max-age`, `must-revalidate`; the same on the 405 page | `CacheHeaders::sessionUsed()`, called where http.03 and http.05 apply: `setExpires(new DateTimeImmutable('+'.$maxAge.' seconds'))` before the three cache calls (`../../../examples/api-symfony-to-laravel/port/app/Http/Middleware/CacheHeaders.php`) | The stricter header comparison (#502, re-judge run 50185308964) showed `Expires` missing on 123 answers; a cache treats an answer without it differently from an already expired one. |
