# Proof

Report: [proof-report.v0.json](../../../examples/api-django-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-django-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner; the run is named in [examples/api-django-to-axum/README.md](../../../examples/api-django-to-axum/README.md).

Status: experimental until a run from `main` is on the proof ledger. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (53 of 454 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50247712538 from `main` (entry `django-to-axum/2026-12-18-50247712538`): 454 of 454.

Hosted run 50033763689: 454 of 454, noise floor 0 of 401, 12 mails and 16 webhook calls on each side, the same. The
local run (a Mac, the original on Python 3.12 from `uv`, the port's release build) gave the same. Planted defects: see
[DEFECTS.md](DEFECTS.md).

## Not covered

- The Django admin, `/docs`, `/openapi.json` and the `/auth/*` session endpoints. CORS requests with an `Origin`: the
  corpus sends none, so only `Vary: origin` of the CORS middleware is proven.
- pydantic's union errors for a wrong-typed field in `PUT /api/user`, and JSON `NaN` or `Infinity` in a body: the
  corpus sends neither.
- Favoriting an article twice: no request does it, so the original's 500 there is not compared (seeded defect
  `favorite-twice-200` was missed).
- Load, latency and concurrent requests.
- The original on another database: only PostgreSQL.
