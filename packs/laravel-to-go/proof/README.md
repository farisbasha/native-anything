# Proof

Report: [proof-report.v0.json](../../../examples/api-laravel-to-go/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-laravel-to-go/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner, run 50380086830 on the pull request's branch (judge and port from the same commit, after the rebase on
`main`).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Hosted branch run 50380086830: 471 of 471 items, 0 findings, noise floor 0 of 419 requests, 16 side effects (4 mails,
12 webhook calls) captured on each side, the two waivers inherited from the laravel-to-axum config (`json-only`,
`no-duplicate-titles`; 6 findings waived). An earlier hosted run 50377003916 (before the last rebase) gave the same
numbers. Local runs (a Mac, the original on PHP 8.1, no Docker): see [PORT-LOG.md](PORT-LOG.md) entries 9 and 10.
Planted defects (hosted run 50380093845): 15 of 17 caught, both misses predicted; see [DEFECTS.md](DEFECTS.md).

## Not covered

- Requests without `Accept: application/json`: Laravel answers HTML or a redirect, the port JSON (the two waived
  `fx-no-accept-header-*` requests).
- The `email` rule: Laravel uses egulias RFCValidation, the port a simpler pattern; `Str::slug` transliteration beyond
  Latin letters with marks and a few ligatures (voku/portable-ascii has far more).
- Mail texts with `& < > " '` (Blade escapes them; the corpus sends none), rate limits. CORS requests with an `Origin`
  and preflights: the corpus sends none, so only `Vary: Origin` and `Cache-Control` of `headers.md` are proven.
- Key order of JSON objects and the escaping of `<`, `>`, `&`: the judge compares parsed bodies (planted defects
  `validation-errors-go-map` and `json-html-escaped`, both expected misses).
- The original on MySQL; queues on a real driver; load, latency and concurrent requests.
