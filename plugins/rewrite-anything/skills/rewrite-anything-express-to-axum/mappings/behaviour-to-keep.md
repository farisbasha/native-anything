---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-express-to-axum/PORT-LOG.md
---
# Behaviour to keep (quirks of the original the port reproduces)

Each row is an answer of the original, read in its exchanges, that a tidy Rust port would change. Change them in a
later, separate change; the report then shows them as intended differences.

| id | Original behaviour | What a tidy Axum port does instead |
|---|---|---|
| keep.01 | An article sent without `tagList` is stored, the request answers 500 `tagList is not iterable`, and the article has no author | 201 with an empty tag list |
| keep.02 | Every list that reaches such an article answers 500 `toAppend.hasFollower is not a function` | the list |
| keep.03 | `PUT /api/user` without a password answers 500 `data and salt arguments required` and stores nothing | 200 |
| keep.04 | `articlesCount` counts article-tag rows | the number of articles |
| keep.05 | `limit=-1`, `limit=abc`, `offset=-1` answer the Postgres error | clamped values |
| keep.06 | A comment id that is not an integer answers 500 `invalid input syntax for type integer: "x"` | 404 or 400 |
| keep.07 | The create answer echoes `tagList` as sent (short tags, spaces, a string) | the stored tags |
| keep.08 | `OPTIONS` on any path answers 204 | 404 or 405 |
| keep.09 | Waiver kept from the shared corpus: a request whose variable was never captured on either side | none |

keep.09: the RealWorld collection creates articles without `tagList` (keep.01), so 22 requests carry a slug or a
comment id that neither side produced. Both sides answer them alike; the `flow/` requests cover the same endpoints.
