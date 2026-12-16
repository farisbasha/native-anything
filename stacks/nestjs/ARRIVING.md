---
when: phase=scaffold|port|fix
evidence: examples/api-spring-to-nestjs/port/src/main.ts
---
# NestJS: arriving (the port is NestJS)

## setup.01 Build, then listen on the PORT variable
- level: must
- check: G8

Compile once and run `node dist/main.js`; `main.ts` ends with `await app.listen(Number(process.env.PORT ?? 8080), '0.0.0.0')`.
Import `reflect-metadata` first.
Do: `npm run build && PORT=3001 npm start`.
Don't: start the proof with `nest start --watch`.

## setup.02 Turn off Nest's body parser and add the original's
- level: must
- check: G16

Create the app with `{ bodyParser: false }` and register the parsers the original has, with its limits.
Do: set Express options (`case sensitive routing`, `etag`) on the instance before `NestFactory.create`, as main.ts does.
Don't: keep Nest's JSON and urlencoded parsers when the original rejected those bodies.

## setup.03 Map every error in one global filter
- level: must
- check: G16

`app.useGlobalFilters(new Filter())` with `@Catch()` turns every exception, Nest's own 404 and 400 included, into the
original's status and body.
Do: start from `SpringErrorFilter` in examples/api-spring-to-nestjs/port/src/main.ts.
Don't: let Nest's `{"statusCode", "message", "error"}` body reach a client.

## setup.04 Set each status code explicitly
- level: must
- check: G16

Put `@HttpCode(...)` on every POST route that the original answers with a status other than 201.
Do: `@Post('users/login')` with `@HttpCode(200)` (examples/api-spring-to-nestjs/port/src/controllers.ts).
Don't: rely on Nest's 201 default for POST.

## setup.05 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: run the migrations before `app.listen`, so ready means tables exist.
Don't: use TypeORM `synchronize: true` when the original has migrations.

## routes.01 Reproduce the original's prefixes and auth order
- level: should
- check: review

Use `@Controller('<prefix>')` and `setGlobalPrefix` only when the original's paths have one. Guards run after routing,
so an original that answers 401 before a 404 needs a middleware in front of Nest (`securityGate` in the example).
