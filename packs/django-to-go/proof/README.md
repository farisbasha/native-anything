# Proof

Report: [proof-report.v0.json](../../../examples/api-django-to-go/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-django-to-go/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow "API proof (hosted)" on a GitHub-hosted
ubuntu runner, run [50421048354](https://github.com/farisbasha/rewrite-anything/actions/runs/50421048354) from the
pull request's branch (judge and port commit 23e88162, the port as merged, after a rebase on `main`). Ledger run
[50449778511](https://github.com/farisbasha/rewrite-anything/actions/runs/50449778511) from `main` (commit c48f5667,
entry `django-to-go/2026-12-19-50449778511` on the `proofs` branch): 470 of 470, noise floor 0 of 417, the same.

Status: computed from the proof ledger, never written here. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

470 of 470 items pass at the default thresholds (417 requests: 166 from the corpus, 251 generated probes; 6 database
tables with the named checks `sessions` and `users_without_session`; 46 access-matrix rows), 0 findings, no waiver.
Noise floor: 0 of 417 requests differ between two runs of the original. Side effects: 31 captured on each side (mail
and webhook calls), the same. The earlier runs gave the same: the fast loop (50404204112, no probes) 219 of 219, the branch runs 50408695627 (port 213341e0) and 50416916535 (port 8107f84d) 470 of 470. Planted defects (hosted run 50412981853): 15 of 19 caught, the 4 misses predicted before any run
([DEFECTS.md](DEFECTS.md)).

## Not covered

- The Django admin, `/docs`, `/openapi.json` and jwt-ninja's `/auth/*` endpoints: not served by the port, not
  requested by the corpus.
- CORS requests with an `Origin` and preflights: the corpus sends none, so only `Vary: origin` is proven; the port
  sends `Access-Control-Allow-Origin: *` for an `Origin` from the source, unproven, and does not answer
  django-cors-headers' preflight.
- Favoriting an article twice (the original's 500), a username of 31 to 60 non-ASCII characters, a timestamp on a
  whole second: invisible to this corpus (the predicted misses of DEFECTS.md).
- JSON `NaN` and `Infinity`, a body in UTF-16 or with a byte order mark, pydantic's union errors for a wrong-typed field
  in `PUT /api/user`, base64 that PyJWT decodes leniently: the corpus sends none of them.
- Headers the judge leaves out by design (`Date`, `Server`, `Content-Length`, `Connection`).
- Load, latency, memory, start time and concurrent requests: the corpus is sequential.
- Methods other than GET in the access matrix.
- The original on another database (PostgreSQL only), and Django REST framework originals (serializers, viewsets):
  a second application would test the validation rules again.
