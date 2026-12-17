# Proof

Report: [proof-report.v0.json](../../../examples/api-rails-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-rails-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner against Ruby China itself; the run is named in
[examples/api-rails-to-axum/README.md](../../../examples/api-rails-to-axum/README.md).

Status comes from the proof ledger, not from this file. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Ledger run 50177817842 from `main` (entry `rails-to-axum/2026-12-17-50177817842`), and the branch run 50104492232 before it: 925 of 925 (818 requests, 99 access rows, 8 database tables), noise floor 0 of 818, no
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
