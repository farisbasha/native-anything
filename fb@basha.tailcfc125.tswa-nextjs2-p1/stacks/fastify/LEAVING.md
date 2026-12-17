---
when: phase=plan|port|fix
evidence: packs/express-to-fastify/mappings/concepts.md
---
# Fastify: leaving (the original is Fastify)

Behaviour Fastify gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the fields a response schema lets through
- level: must
- check: G16

A `response` schema on a route makes Fastify serialise only the properties it lists and coerce their types.
Do: return exactly the schema's fields from the port, with the schema's types.
Don't: send the whole model object because the handler returns it.
Why: the original never sent the extra fields (a password hash included).

## keep.02 Keep Fastify's error body
- level: must
- check: G16

Without `setErrorHandler`, an error answers `{"statusCode", "code", "error", "message"}`. A failed schema
check is a 400 with `code: "FST_ERR_VALIDATION"` and a message like `body must have required property 'title'`.
Do: copy the status, keys and message text from the original's responses.
Don't: answer with the target framework's validation body.

## keep.03 Keep the 404 body for unknown routes
- level: should
- check: review

The default not-found answer is JSON: `{"message": "Route GET:/x not found", "error": "Not Found", "statusCode": 404}`.
A route with another method also gets it. Read `setNotFoundHandler` when the original sets one.

## keep.04 Keep the content type answers
- level: should
- check: review

Fastify parses `application/json` and `text/plain` (as a string), answers 415 for other content types with a body,
400 for an empty body sent as JSON, and 413 above `bodyLimit` (1 MiB by default).

## keep.05 Keep schema coercion and defaults
- level: should
- check: review

Fastify's Ajv runs with `coerceTypes: 'array'` and `useDefaults: true`: `?limit=5` reaches the handler as the number
5 and a missing property with a `default` is filled in. The port must do the same before its handler runs.

## keep.06 Keep strict trailing slash and case
- level: should
- check: review

By default `/users/` and `/Users` do not match `/users` (404), unless `ignoreTrailingSlash` or `caseSensitive: false`
is set. A port to Express answers them.

## keep.07 Keep the hook order around the handler
- level: should
- check: review

Hooks run as `onRequest`, `preParsing`, `preValidation`, `preHandler`, handler, `preSerialization`, `onSend`. An
`onRequest` auth hook answers 401 before body validation; a `preHandler` one answers after it.
