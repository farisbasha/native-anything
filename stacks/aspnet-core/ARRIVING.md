---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/aspnet-core
---
# ASP.NET Core: arriving (the port is ASP.NET Core)

## setup.01 Bind to the port the config names
- level: must
- check: G8

Start the built app with `ASPNETCORE_URLS=http://0.0.0.0:$PORT` and no launch profile.
Do: `ASPNETCORE_URLS=http://0.0.0.0:3001 dotnet run --no-launch-profile`.
Don't: rely on `launchSettings.json`; it is ignored outside `dotnet run`.

## setup.02 Run in Production mode
- level: must
- check: G16

Set `ASPNETCORE_ENVIRONMENT=Production` unless the original runs as Development.
Do: match the environment name the original runs with.
Don't: prove with the developer exception page answering 500s with HTML.

## setup.03 Shape errors like the original
- level: must
- check: G16

Register `UseExceptionHandler`, the status code pages and `InvalidModelStateResponseFactory` with the original's status
codes and bodies, before the first route.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: keep ProblemDetails when the original answers another shape.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, applies its migrations and loads the same seed rows as the original.
Do: load the seed from the same SQL or the same `HasData` values the original uses.
Don't: seed with generated values that differ per run.

## setup.05 Set the JSON options once
- level: should
- check: review

Configure `JsonSerializerOptions` in one place (naming, null handling, enum converter) to match the original's output.
