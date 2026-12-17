---
when: phase=plan|port|fix
evidence: test/fixtures/detect/aspnet-core
---
# ASP.NET Core: leaving (the original is ASP.NET Core)

Behaviour ASP.NET Core gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the model-validation 400 of ApiController
- level: must
- check: G16

With `[ApiController]`, a body that fails binding or data annotations is a 400 `application/problem+json` with
`type`, `title`, `status`, `errors` (field to list of messages) and `traceId`, before the action runs.
Do: copy `type`, `title` and the field names in `errors` from the original's answers; compare with `traceId` ignored.
Don't: send the target's validation body or a 422.

## keep.02 Keep camelCase and nulls from System.Text.Json
- level: must
- check: G16

The web defaults write property names in camelCase, write `null` properties, read names case-insensitively, and write
enums as numbers unless a `JsonStringEnumConverter` is registered.
Do: read `AddJsonOptions` and `[JsonPropertyName]` before writing the port's serializers.
Don't: write `PascalCase` keys or drop `null` keys.

## keep.03 Keep the bodies of 401, 404 and 500
- level: must
- check: G16

JWT bearer answers 401 with no body and `WWW-Authenticate: Bearer`. An unknown route is 404 with no body unless
`UseStatusCodePages` or `AddProblemDetails` is on. Outside Development an exception is 500 with no body unless
`UseExceptionHandler` shapes it.
Do: read the middleware in `Program.cs` and port each status and body.
Don't: add a JSON body where the original sends none.

## keep.04 Keep case-insensitive routes
- level: should
- check: review

ASP.NET Core routing ignores case, so `/api/todoitems` reaches `TodoItemsController`. Clients may call either.

## keep.05 Keep date and decimal formats
- level: should
- check: review

`DateTime` is written as ISO 8601 with as many fraction digits as it holds, with `Z` or an offset only when its kind
says so. Compare dates and decimals in the original's answers before writing formatters.
