# Proof

Report: [proof-report.v0.json](../../../examples/api-laravel-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-laravel-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner; the run is named in [examples/api-laravel-to-axum/README.md](../../../examples/api-laravel-to-axum/README.md).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (55 of 455 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50250777027 from `main` (entry `laravel-to-axum/2026-12-18-50250777027`): 455 of 455.

Ledger run 50150352733 from `main` (entry `laravel-to-axum/2026-12-17-50150352733`), and the branch run 50095376966 before it: 455 of 455, noise floor 0 of 403, 16 side effects (mails and webhook calls) captured on each
side, the two waivers inherited from the laravel-to-express config (`json-only`, `no-duplicate-titles`). The local run
(a Mac, the original on PHP 8.1, the port's release build, no noise run) gave 455 of 455 too. Planted defects: see
[DEFECTS.md](DEFECTS.md).

## Not covered

- Requests without `Accept: application/json`: Laravel answers HTML or a redirect, the port JSON (the two waived
  `fx-no-accept-header-*` requests).
- The `email` rule: Laravel uses egulias RFCValidation, the port a simpler pattern; `Str::slug` transliteration of
  non-Latin scripts (the port strips combining marks only).
- Mail texts with `& < > " '` (Blade escapes them; the corpus sends none), rate limits. CORS requests with an `Origin` and
  preflights: the corpus sends none, so only `Vary: Origin` and `Cache-Control` of `headers.md` are proven.
- The original on MySQL; queues on a real driver; load, latency and concurrent requests.
