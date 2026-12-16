---
when: phase=discover
evidence: examples/api-spring-to-nestjs/port
---
# NestJS: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Nest application, from `rwa detect --json`.

## run.01 Build once, then run the compiled main
- level: must
- check: G2

Record `build` (`nest build` or `tsc`) and run `node dist/main` (`start:prod` in Nest's scaffold). Take `ports` and
the host from `app.listen(` in `src/main.ts`: `await app.listen(3000);` gives `[3000]`.
Do: `"run": {"command": "node dist/main.js", "evidence": {"file": "examples/api-spring-to-nestjs/port/package.json", "quote": "\"start\": \"node dist/main.js\""}}`.
Don't: use `start:dev` (`nest start --watch`); it recompiles and restarts on file changes.

## routes.01 Join every prefix of a route
- level: must
- check: G1

A path is `setGlobalPrefix` + version + `RouterModule` path + `@Controller('x')` + `@Get(':id')`. Read `main.ts` for
`setGlobalPrefix('api', { exclude })` and `enableVersioning` (`VersioningType.URI` adds `/v1`). Write `{param}`.
Do: quote `@Controller('articles/:slug/comments')` (examples/api-spring-to-nestjs/port/src/controllers.ts) with its `@Post()` as `POST /articles/{slug}/comments`.
Don't: list the controller path without the global prefix or version.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `{"name": "slug", "in": "path", "sample": "<a slug the seed inserts>"}`.
Don't: invent a value the seed never creates.

## auth.01 Find the guard or middleware that reads the credential
- level: must
- check: G1

Search `@UseGuards(`, `APP_GUARD`, `AuthGuard('jwt')`, `PassportStrategy`, `@Public()` and middleware in
`configure(consumer)`. A global guard covers every route except the ones a decorator opens.
Do: quote `const token = tokenOf(req.headers.authorization);` (examples/api-spring-to-nestjs/port/src/security.ts) and set `header: "Authorization"`.
Don't: mark a route `auth: false` without checking for a global guard.

## seed.01 Find the reset and the seed the project already uses
- level: must
- check: G2

Look in scripts (`migration:run`, `seed`, `db:reset`), TypeORM data sources (`synchronize: true`), prisma, MikroORM
and compose files. None: a blocking unknown.
Do: `{"question": "No reset script: may we recreate the database from the migrations?", "blocks": "scaffold"}`.
Don't: invent `npm run db:reset`.

## traps.01 Record the platform and global pipes
- level: should
- check: review

Note the platform (`platform-express` or `platform-fastify`), `ValidationPipe` options, global filters and
interceptors, and `@HttpCode` on POST routes (LEAVING.md uses them).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
