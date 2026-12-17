---
when: phase=port|fix, area=routing
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Routes and URLs

| id | Symfony | Laravel | Why |
|---|---|---|---|
| routing.01 | `#[Route]` names and paths, `path()`/`url()` | keep the original's route names and write a generator with Symfony's rules (`../../../examples/api-symfony-to-laravel/port/app/Support/Routes.php`) | `route()` cannot write trailing slashes (`/en/blog/`) and adds parameters differently. |
| routing.02 | a trailing parameter equal to its default is left out | the same: `homepage` in English is `/`, in French `/fr` | Links and redirect targets differ otherwise. |
| routing.03 | `_route_params` are the path parameters | build "current route parameters" from `$route->parameterNames()` only | Laravel's route parameters also hold the route defaults: `?smaxage=10` appeared on every language link (log 7). |
| routing.04 | the request's `_locale` is added only to routes that have one | add it only when the path has `{_locale}` | `/logout?_csrf_token=...&_locale=en` (log 8). |
| routing.05 | `enabled_locales` limit `{_locale}` | `->where('_locale', implode('|', $locales))` | An unknown locale is a 404, not a page in English. |
| routing.06 | `{id:post}`, `#[MapEntity]`: the entity is loaded before `#[IsGranted]` | `Route::bind()` (404) and run the access check after `SubstituteBindings` | An unknown post is a 404 even for a visitor who is not signed in. |
| routing.07 | `Requirement::POSITIVE_INT`, `ASCII_SLUG` | `[1-9][0-9]*`, `[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*` | `/blog/page/0` and an underscore in a slug are 404s. |
| routing.08 | `methods: ['POST']` | `Route::post`; Laravel answers 405 with `Allow: POST` as Symfony does | Checked by two requests of the proof. |
| routing.09 | arguments resolve in order: a non-nullable \`#[CurrentUser] User\` before the entity sends a visitor who is not signed in to the sign-in page before any 404 | check the user first, then load the entity in the action | An anonymous comment on an unknown post: 302 to the sign-in page, not 404 (log 16). |
