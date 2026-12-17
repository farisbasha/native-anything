---
when: phase=scaffold|port|fix
evidence: examples/api-laravel-express/rig/laravel-entrypoint.sh
---
# Laravel: arriving (the port is Laravel)

## setup.01 Bind to the port the config names
- level: must
- check: G8

Serve `public/index.php` on `$PORT`, with `php artisan serve --host=0.0.0.0 --port=$PORT` or the built-in server.
Do: `exec php -S "0.0.0.0:${PORT:-18101}" -t public public/index.php` as in the example entrypoint.
Don't: hard-code the original's port; both sides run at once.

## setup.02 Set the api prefix to the original's
- level: must
- check: G16

Laravel adds `/api` to `routes/api.php`. Change the prefix where it is set when the original serves elsewhere.
Do: compare one full URL of the original with the port's before porting a second route.
Don't: keep `/api` when the original serves at `/`.

## setup.03 Render errors like the original
- level: must
- check: G16

Map each exception to the original's status and body in the exception handler, with `APP_DEBUG=false`.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: keep Laravel's `message` body when the original answers another shape.

## setup.04 Reset with the original's data
- level: must
- check: G9

Make `php artisan migrate:fresh --seed --force` load the same rows as the original's seed.
Do: write the seed rows as fixed values in `DatabaseSeeder`.
Don't: seed with factories; Faker gives other values each run.

## setup.05 Answer JSON whatever the Accept header
- level: should
- check: review

Force JSON rendering for API routes when the original always answers JSON, so a request without `Accept` still gets it.

## setup.06 Keep a view's leading whitespace when the HTML must match
- level: should
- check: G16

Evidence: packs/symfony-to-laravel/examples/symfony-demo/PORT-LOG.md entries 4 and 5. Laravel left-trims every rendered view
(PhpEngine::evaluatePath); an included partial loses its first line's indentation.
Do: register a Blade engine whose evaluatePath() returns the buffer untrimmed, as packs/symfony-to-laravel/mappings/twig-to-blade.md twig.01.
Don't: re-indent every partial by hand to make up for the trim.

## setup.07 Render a layout's default section only when the page does not define it
- level: should
- check: G16

Blade runs the default body of `@section ... @show` even when the child replaced it: queries, session reads, flash reads.
Do: `@if (array_key_exists('name', $__env->getSections()))@yield('name')@else ... @endif` (twig.02).
Don't: use `@hasSection` for this; it is false for a section defined as empty.
