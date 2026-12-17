# Proof

Report: [proof-report.v0.json](../../../examples/api-express-to-go/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-express-to-go/results/report.html).
Plan: [PREREG.md](PREREG.md). Log: [PORT-LOG.md](PORT-LOG.md). Planted defects: [DEFECTS.md](DEFECTS.md).

Status: computed from the proof ledger; experimental until a run from `main` is recorded there. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

576 of 576 items pass, 0 high, 0 medium, 0 low findings (22 waived cascades), noise floor 0 of 554. The same numbers in
a local run (17 Dec 2026, macOS, both services native, Postgres 17) and in hosted run
[49989836921](https://github.com/farisbasha/rewrite-anything/actions/runs/49989836921) from the branch, which is the
committed report. Planted defects: 16 of 17 caught in hosted run 49992415916, each as expected (DEFECTS.md).

## Not covered

- Load, latency and concurrent requests: the corpus is sent one request at a time.
- `X-Powered-By`, `ETag` and conditional GETs; JSON key order; exact timestamps and ids (masked); media type parameters.
- Bodies over 100 kB, compressed bodies, charsets other than UTF-8 (only the rejection of `latin1` is checked).
- The frontend and the static file serving of `NODE_ENV=production`.
- Other ORMs, other databases, uploads, streaming, websockets, background jobs. One application only.
- Passwords over 72 bytes (the port cuts them like the native bcrypt; no request checks it here).
- The cause of the `createdAt` flake in port log entry 10 is measured, not proven.
