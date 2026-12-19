# Proof

Report: [proof-report.v0.json](../../../examples/api-rails-to-go/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-rails-to-go/results/report.html), agent
file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted ubuntu
runner against Ruby China itself: the ledger run 50456593488 from `main`, named in
[examples/api-rails-to-go/README.md](../../../examples/api-rails-to-go/README.md).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Ledger run 50456593488 from `main` (entry `rails-to-go/2026-12-19-50456593488`): 953 of 953 (846 requests, 99 access
rows, 8 database tables), 0 findings, noise floor 0 of 846, no waiver. The committed report is a copy of this run. The
branch runs 50453945381 (after the last rebase) and 50423900247 gave the same numbers, the run without probes
50422335968 384 of 384. Planted defects (hosted runs 50430766148 and 50430768963): 16 of
18 caught, both misses predicted; see [DEFECTS.md](DEFECTS.md).

## Not covered

- The web pages, uploads (photos answer a 500 after the parameter checks), WebSocket, the search index, Devise mails,
  push notifications.
- Markdown outside the subset (headings, lists, tables, block quotes, images, attributes on raw HTML, a language on a
  fenced block, CJK spacing, Twemoji, video embeds); the corpus stays inside it.
- A topic with exactly five likes (the `popular` boundary), and the order of keys in a body (the judge compares by
  key): both planted as defects and predicted as misses.
- Format suffixes (`/topics.json`), CORS requests with an `Origin` and preflights, `HEAD`, ETag; load, latency and
  concurrent requests.
- The models' callbacks and the Markdown pipeline were ported from the Axum port of this original and checked by the
  proof, not read line by line in Ruby China (PORT-LOG, "What I read").
- Go versions other than 1.26 and pgx other than 5.13; the monthly fresh re-proof moves them.
