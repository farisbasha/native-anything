---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-express-to-hono/results/parity-report.v0.json
---
# Behaviour to keep (quirks of the original the port reproduces)

The first run of this port already passed, because the Fetch-API traps below were taken from the Express to Fastify
pack before writing a line. Each row says whether the port reproduces the quirk. Change them in a later, separate
change; the report will then show them as intended differences.

| id | Original behaviour | What a clean Hono port does instead | Reproduced here | Seen in |
|---|---|---|---|---|
| keep.01 | A request without a JSON content type reaches the handler with `req.body` undefined; the handler fails with a `TypeError` that becomes a 500 with the JS error message in `errors.body[0]` | parse the body for every request, or answer 400/415 | yes, the body middleware only reads `application/json` | probe `body-no-content-type` (passes) |
| keep.02 | Every non-HTTP-semantic error (a `TypeError`, a database error) is a 500 whose body carries the exception message | a generic 500 text page from Hono's default error handler | yes, `app.onError` | probes `field-missing`, `body-null`, `body-empty-object` (pass) |
| keep.03 | Unknown route: JSON `{"errors":{"body":["Not found"]}}` for GET and Express's HTML page for other methods | one JSON or text 404 | yes, `app.notFound` | probes `unknown-route`, `method-unsupported` (pass) |
| keep.04 | Article creation without `tagList` returns 500 `tagList is not iterable` | 201 with an empty tag list | yes, the controller is the original's | the waiver below |
| keep.05 | Any `OPTIONS` request answers 204 | 404 unless it is a preflight | yes, the CORS middleware | access matrix (passes) |
| keep.06 | Routes match case-insensitively (`/API/Tags` works) | 404 | **no**: the port is case-sensitive and the corpus never requests a path in another case, so the report cannot see it | none; a known gap, left for a corpus request to prove |
| keep.07 | Waiver kept in the proof config: a request whose variable was never captured on either side | none | yes | 22 requests of the conformance collection depend on an article or comment id that the original never produces. They are sent to both sides with the placeholder and both answer alike; the `flow/` requests exercise the same endpoints with a body the original accepts. |

Evidence: [the report](../../../examples/api-express-to-hono/results/parity-report.v0.json) (436 of 436 items pass).
