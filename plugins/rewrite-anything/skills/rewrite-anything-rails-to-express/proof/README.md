# Proof

Report: [proof-report.v0.json](../../../examples/api-rails-to-express/results/rails-vs-express/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-rails-to-express/results/rails-vs-express/report.html),
agent file: `findings.json` next to them.

Measured 17 Dec 2026 on a Linux box with Docker: Ruby China (commit `0bad08a`, Rails 8.0.3, plus two fixture patches)
against the Express port. 818 requests per run (277 written for this application, 541 generated probes), database mapped
to eight logical tables, an anonymous and a second-user role with isolated write trials.

- 925 of 925 items pass; 0 counted findings. The noise floor (a second run of Rails itself) differs in 0 of 818 requests.
- No waiver was needed.
- Two fixture patches change the original so that two runs agree (inline jobs, a stable topic order). They are listed in the
  example `patches/README.md`.
- One corpus, one pair, JSON only; the Markdown renderer is a documented subset. The limits are written in the example README.

## Re-proven (18 Dec 2026)

Ledger run 50338766638 from `main` (entry `rails-to-express/2026-12-18-50338766638`): 953 of 953, after the judge measured
`Expires` of a response without `Date` from its receipt (#645, issue #612) and the port answered the web app's catch-all 404
(#647, rule `headers.07`); the corpus now has the 405 and 415 probes of #503. The committed report is a copy of this run.

## Under the stricter header comparison (#502)

Ledger run 50304892644 from `main` (entry `rails-to-express/2026-12-18-50304892644`): 905 of 925, **fail**, and the committed
report is now a copy of it (the numbers above are the 17 Dec run). The re-judge of #502 (hosted run 50185308964) had failed the
port on 818 items; the port now sends the headers of [mappings/headers.md](../mappings/headers.md). The 20 findings left are one
judge issue, #612: Puma sends no `Date`, so the cookie comparison reads the original's `_homeland_session` `Expires` as presence
only and the port's (Node always sends `Date`) as a lifetime of 90 days, the same lifetime as the original's `expire_after`.
The port keeps Node's `Date`; the judge now compares the two alike (#645).

Status comes from the proof ledger, not from this file: `rwa ledger pull`, then `rwa pack check packs/rails-to-express`.
See [the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
