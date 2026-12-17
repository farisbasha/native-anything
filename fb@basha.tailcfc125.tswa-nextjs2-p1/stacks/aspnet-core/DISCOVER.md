---
when: phase=discover
evidence: test/fixtures/detect/aspnet-core
---
# ASP.NET Core: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per ASP.NET Core service, from `rwa detect --json`.

## run.01 Take run from the Dockerfile, else dotnet run with a fixed profile
- level: must
- check: G2

Use the Dockerfile `ENTRYPOINT`, else `dotnet run --project <name>.csproj`. Only `dotnet run` reads `launchSettings.json`.
Do: quote `"applicationUrl": "http://localhost:5080"` (test/fixtures/detect/aspnet-core/Properties/launchSettings.json) and set `ports: [5080]`.
Don't: take the port from `launchSettings.json` when the run command is the Dockerfile's.

## run.02 Record the environment name
- level: should
- check: review

Put `ASPNETCORE_ENVIRONMENT` in `env`: `Development` turns on the developer exception page and its own appsettings.

## routes.01 List attribute routes with their tokens replaced
- level: must
- check: G1

In controllers, join the class `[Route]` with each `[HttpGet]`, `[HttpPost]`, `[HttpPut]`, `[HttpPatch]`,
`[HttpDelete]`. `[controller]` is the class name without `Controller`; `[action]` is the method name. Drop
constraints: `{id:int}` becomes `{id}`. A template starting with `/` or `~/` ignores the class route.
Do: `[Route("api/[controller]")]` on `TodoItemsController` and `[HttpGet("{id}")]` give `GET /api/TodoItems/{id}`.
Don't: leave `[controller]` in the path.

## routes.02 List minimal API routes with their group prefixes
- level: must
- check: G1

Find `app.MapGet`, `MapPost`, `MapPut`, `MapPatch`, `MapDelete`, `MapMethods`, and follow each `MapGroup("/prefix")`
variable to its calls.
Do: quote `app.MapGet("/todos", () => new[] { 1 });` (test/fixtures/detect/aspnet-core/Program.cs) for `GET /todos`.
Don't: drop the prefix of `var api = app.MapGroup("/api");` from `api.MapGet("/items/{id}", ...)`.

## auth.01 Find the authentication scheme and the protected routes
- level: must
- check: G1

Search `AddAuthentication`, `AddJwtBearer`, `AddCookie`, `AddIdentity`. A route is `auth: true` under `[Authorize]` on
its method or class, `.RequireAuthorization()`, or a fallback policy, unless `[AllowAnonymous]` sits on it.
Do: quote `.AddJwtBearer(` and set `kind: "jwt-bearer"`, `header: "Authorization"`.
Don't: mark a route public because its method has no attribute; check the class and the fallback policy.

## seed.01 Find the EF Core migrations and the seed
- level: must
- check: G2

Look for `Migrations/*.cs`, `Database.Migrate()` or `EnsureCreated()` in `Program.cs`, `HasData` in `OnModelCreating`
and seed code at startup. With the tool: `dotnet ef database drop --force`, then `dotnet ef database update`.
Do: `{"question": "Seeds come from HasData only: may reset drop the database and run Migrate()?", "blocks": "scaffold"}`.
Don't: write a reset that needs the `dotnet-ef` tool when the project does not install it.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
