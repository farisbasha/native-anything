---
when: phase=port|fix, mode=api
level: should
check: review
evidence: https://github.com/farisbasha/rewrite-anything/actions/runs/49630357298
---
# Behaviour to keep (quirks of the original the port reproduces)

Each row was found by a finding in a run and removed by reproducing the original. Change them in a later,
separate change; the report will then show them as intended differences.

| id | Original behaviour | What a clean Fastify port does instead | Seen in |
|---|---|---|---|
| keep.01 | A request without a JSON content type reaches the handler with `req.body` undefined; the handler fails with a `TypeError` that becomes a 500 with the JS error message in `errors.body[0]` | 415 or 400 from Fastify's content-type handling | probe `body-no-content-type` on register, login, update user, create article, create comment (6 findings in the first run) |
| keep.02 | Every non-HTTP-semantic error (a `TypeError`, a database error) is a 500 whose body carries the exception message | a generic 500 | probes `field-missing`, `body-null`, `body-empty-object` |
| keep.03 | Unknown route: JSON `{"errors":{"body":["Not found"]}}` for GET and Express's HTML page for other methods | one JSON 404 | probes `unknown-route`, `method-unsupported` |
| keep.04 | Article creation without `tagList` returns 500 `tagList is not iterable` | 201 with an empty tag list | the RealWorld conformance collection never sends `tagList`; see the waiver below |
| keep.05 | Any `OPTIONS` request answers 204 | 404 unless it is a preflight | access matrix |
| keep.06 | Waiver kept in the proof config: a request whose variable was never captured on either side | none | 22 requests of the conformance collection depend on an article or comment id that the original never produces. They are sent to both sides with the placeholder, both answer alike, and the `flow/` requests of the config exercise the same endpoints with a body the original accepts. |

Evidence: [first run](https://github.com/farisbasha/rewrite-anything/actions/runs/49630357298) (357 of 385 items
pass, 6 low findings, all `body-no-content-type`), [passing run](https://github.com/farisbasha/rewrite-anything/actions/runs/49631946247)
(436 of 436 after the content-type parser change).
