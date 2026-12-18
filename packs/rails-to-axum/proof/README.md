# Proof

Report: [proof-report.v0.json](../../../examples/api-rails-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-rails-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner against Ruby China itself; the run is named in
[examples/api-rails-to-axum/README.md](../../../examples/api-rails-to-axum/README.md).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Ledger run 50338706561 from `main` (entry `rails-to-axum/2026-12-18-50338706561`): 953 of 953, after the judge measured
`Expires` of a response without `Date` from its receipt (#645, issue #612) and the port answered the web app's catch-all 404
(#647, rule `headers.07`); the corpus now has the 405 and 415 probes of #503. The committed report is a copy of this run.

Earlier the same day: Under the stricter header comparison (#502): ledger run 50300018451 from `main` (entry `rails-to-axum/2026-12-18-50300018451`),
905 of 925, **fail**, and the committed report is now a copy of it. The re-judge of #502 (hosted run 50185308964) had failed the
port on 818 items; the port now sends the headers of [mappings/headers.md](../mappings/headers.md). The 20 findings left are one
judge issue, #612: Puma sends no `Date`, so the cookie comparison reads the original's `_homeland_session` `Expires` as presence
only and the port's (hyper always sends `Date`) as a lifetime of 90 days, the same lifetime as the original's `expire_after`.
The port keeps hyper's `Date`; the judge now compares the two alike (#645).

Before that change: Ledger run 50177817842 from `main` (entry `rails-to-axum/2026-12-17-50177817842`), and the branch run 50104492232 before it: 925 of 925 (818 requests, 99 access rows, 8 database tables), noise floor 0 of 818, no
waiver. The local runs on a Mac used the proven Express port as a stand-in for Ruby China (384 of 384 without probes,
925 of 925 with them); they are not evidence on their own. Planted defects: see [DEFECTS.md](DEFECTS.md).

## Not covered

- The web pages, uploads (photos answer a 500 after the parameter checks), WebSocket, the search index, Devise mails,
  push notifications.
- Markdown outside the subset (headings, lists, tables, block quotes, images, attributes on raw HTML, a language on a
  fenced block, CJK spacing, Twemoji, video embeds); the corpus stays inside it.
- A topic with exactly five likes (the `popular` boundary; seeded defect `popular-includes-five-likes` was missed).
- Format suffixes (`/topics.json`), CORS, `HEAD`, ETag and cache headers; load, latency and concurrent requests.
- The models' callbacks and the Markdown pipeline were ported from the Express port of this original and checked by
  the proof, not read line by line in Ruby China (PORT-LOG, "What I read").
