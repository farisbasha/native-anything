# Proof

Report: [proof-report.v0.json](../../../examples/api-flask-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-flask-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner; the run is named in [examples/api-flask-to-axum/README.md](../../../examples/api-flask-to-axum/README.md).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (37 of 541 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50249676662 from `main` (entry `flask-to-axum/2026-12-18-50249676662`): 541 of 541.

Ledger run 50100142201 from `main` (entry `flask-to-axum/2026-12-17-50100142201`), and the branch run 50094434029 before it: 541 of 541, noise floor 0 of 518, the one waiver inherited from the flask-to-fastapi config
(`corpus-cascade-both-sides`). The local run (a Mac, the original on Python 3.12 from `uv`, the port's release build,
no noise run) gave 541 of 541 too. Planted defects: see [DEFECTS.md](DEFECTS.md).

## Not covered

- CORS requests with an `Origin` header and preflights with `Access-Control-Request-Method`: the corpus sends neither,
  so only the no-`Origin` answer of `headers.01` is proven.
- JSON `NaN`, `Infinity` and lone surrogate escapes in a body: Python's `json.loads` accepts them, serde_json does
  not (the port answers 400). The corpus sends none.
- An email with a non-ASCII domain (marshmallow retries it through Python's `idna` codec; the port does not), and
  `int()` of non-ASCII digits.
- A PyJWT header that is valid UTF-8 but broken JSON further on: only the first position of Python's message is ported.
- Werkzeug's merging of repeated slashes (`/api//tags`) and a `%2F` inside a path segment.
- A slug that differs between the two sides: each side's slug is captured from its own create answer and read back
  with it, and the database tables do not compare slugs (seeded defect `slug-ascii-only` was missed).
- Load, latency and concurrent requests; the original on another database (only SQLite).
