---
when: phase=discover
evidence: examples/api-laravel-express
---
# Laravel: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Laravel app, from `rwa detect --json`.
`php artisan route:list` and other artisan commands run the app's code: read the files instead.

## run.01 Take run from the Dockerfile or the entrypoint
- level: must
- check: G2

Use the container command, else `php artisan serve --port=8000`. Put the `.env.example` names it needs in `env`.
Do: quote `exec php -S "0.0.0.0:${PORT:-18101}" -t public public/index.php` (examples/api-laravel-express/rig/laravel-entrypoint.sh).
Don't: copy values from `.env` into discovery.

## routes.01 Add the api prefix to every route in routes/api.php
- level: must
- check: G1

Routes in `routes/api.php` get `/api` from `RouteServiceProvider` (Laravel 10 and before) or `withRouting` in
`bootstrap/app.php` (Laravel 11). Quote the line that sets it. Join `Route::prefix('x')->group(...)` prefixes.
Do: quote `Route::get('/user', fn () => 1);` (test/fixtures/detect/laravel/routes/api.php) for `GET /api/user`.
Don't: list `/user` without the prefix, or assume `/api` without the line that sets it.

## routes.02 Expand resource routes
- level: must
- check: G1

`Route::apiResource('photos', PhotoController::class)` is `GET /photos`, `POST /photos`, `GET /photos/{photo}`,
`PUT` and `PATCH /photos/{photo}`, `DELETE /photos/{photo}`; apply `only` and `except`. `{id?}` gives two routes.
Do: list each expanded route with the `apiResource` line as its quote.
Don't: list the resource as one route.

## auth.01 Find the guard on each route group
- level: must
- check: G1

Read `config/auth.php` and the `middleware('auth:...')` on groups and routes. `auth:sanctum` is Sanctum
(`kind: "token"`, `Authorization: Bearer`), `auth:api` with Passport is `kind: "oauth"`, a custom guard needs its file.
Do: quote the `Route::middleware('auth:sanctum')` line and give the routes inside it `auth: true`.
Don't: mark a route `auth: true` when it only reads `$request->user()` without the middleware.

## seed.01 Take the reset from migrate:fresh and the seeders
- level: must
- check: G2

Reset is `php artisan migrate:fresh --seed --force` when `database/seeders/DatabaseSeeder.php` seeds, else without
`--seed`. Check that the seeders give the same rows every run; factories use Faker and change per run.
Do: quote `php artisan migrate:fresh --force` (examples/api-laravel-express/rig/laravel-entrypoint.sh).
Don't: run it yourself during discover; it erases the database it points at.

## traps.01 Record what the global middleware does
- level: should
- check: review

Note `TrimStrings`, `ConvertEmptyStringsToNull`, `throttle:api` (`app/Http/Kernel.php` or `bootstrap/app.php`).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
