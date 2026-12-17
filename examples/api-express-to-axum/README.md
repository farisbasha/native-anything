# Example: RealWorld (Conduit), Express 5 to Axum 0.8 (Rust)

A Rust port of an Express backend (Axum, Tokio, sqlx), proven by `rwa prove api` **in this repository's CI on a
GitHub-hosted ubuntu runner**, with nothing run on a maintainer's machine.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5 + Sequelize + Postgres (Node 22) | Axum 0.8 + Tokio + sqlx + Postgres (Rust 1.92), same schema | 655 of 655 (verdict `pass`) | 0 / 0 / 0 (22 waived, see below) | 0 of 630 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`, the seeded-defect result
[results/mutants.json](results/mutants.json). Produced by hosted run 50025657183 (earlier: 49972965763, 436 of 436 on the shared corpus only; 49976157436, 522 of 522 before the Go lane's requests were imported).

## What is compared

- 630 requests per run: the RealWorld conformance collection (157, Bruno), the shared `flow/` requests of
  `examples/api-express-to-fastify` (30) and the Go lane's `edge/` (60) and `cors/` (5) requests of
  `examples/api-express-to-go`, all imported with `examples/adapters/config-requests` (none copied); this proof's own
  26 `quirks/` requests (a mixed-case path, a trailing slash, `PUT /api/articles/feed`, a parameter that cannot be
  decoded, a `latin1` charset, an empty JSON body, text after the JSON, `tagList` as a string and with a number in it,
  a repeated query key, values of the wrong type in `PUT /api/user`, a password that is a number, a favorite and a
  follow sent twice, `OPTIONS` and `HEAD`); and 352 generated probes. With 6 database tables and 19 access-matrix
  rows, 655 items.
- The waiver `corpus-cascade-both-sides` (22 items), the same as in the other Express proofs of this original: the
  RealWorld collection creates articles without `tagList`, the original answers 500 and never yields their slug or
  comment id, so both sides get the same placeholder and answer alike (`packs/express-to-axum` `keep.09`).
- Status, the normalised JSON body and the headers `content-type`, `www-authenticate`, `allow`, `location`, `vary` and
  the CORS response headers (the Go lane's list) of every response.
- The database after the run, through six logical tables (users, articles, comments, follows, favorites, tags) with
  one SQL per table, the same on both sides because the port creates the original's schema.
- The access matrix: 19 GET endpoint rows by three roles (anonymous, a second user, as written).

## How the port was made

The original's answers are the specification: 130 of its 475 answers outside the `quirks/` requests are 500s whose body is a
JavaScript, Postgres, jsonwebtoken or bcrypt message, so the port reproduces those texts at the same statements. The
HTTP layer is rebuilt as tower layers in Express' order (`port/src/express.rs`): `cors()`, `express.json()` with
V8's JSON.parse messages (`port/src/v8json.rs`, tested against a table Node produced), and Express' case-insensitive
path matching in front of Axum's router. The data layer replaces Sequelize with sqlx runtime queries on the same
tables, sending the SQL of Sequelize's query log where the row order or the error depends on it (`port/src/db.rs`).
Handlers follow the original's statement order (`port/src/handlers.rs`). Where the pack was wrong or silent, and the
rule each case became, is in [PORT-LOG.md](PORT-LOG.md); the rules are in
[packs/express-to-axum](../../packs/express-to-axum).

## Can the proof fail? Seeded defects

`scripts/api-proof/mutants.mjs` planted 18 Rust porting mistakes one at a time
([rig/mutants.json](rig/mutants.json)): 17 caught, 1 missed for the reason the table gives; the unmodified port had no
finding (hosted run 49998996626, `--noise-runs 0`). `dates-without-millis` was missed in an earlier run (49976166661);
since #345 the judge keeps the shape of a masked timestamp, so the format is compared and the defect is caught.

| defect | what is wrong | result | first finding, or why it is missed |
|---|---|---|---|
| `tag-list-missing-is-empty` | an article sent without tagList is created with no tags (the original answers 500 and leaves an author-less article) | caught (48 findings) | POST /api/articles returns 201 on axum; express returns 500 |
| `rollback-on-tag-failure` | a failed tag loop deletes the article it just inserted (a transaction the original does not have) | caught (3 findings) | POST /api/articles returns 500 on axum; express returns 422 |
| `bad-json-422` | a body that is not valid JSON answers 422 instead of 500 | caught (25 findings) | POST /api/users (body is not valid JSON) returns 422 on axum; express returns 500 |
| `null-bio-dropped` | a null bio is left out of the JSON (skip_serializing_if) instead of written as null | caught (59 findings) | POST /api/users: axum omits field(s) `user.bio` that express returns |
| `followers-count-snake-case` | the profile field is serialised as followers_count (serde's default field name) | caught (54 findings) | POST /api/articles: axum adds field(s) `article.author.followers_count` that express does not return |
| `dates-without-millis` | createdAt and updatedAt lose their milliseconds (2026-12-17T01:18:00Z) | caught (43 findings) | POST /api/articles: value of `article.createdAt`, `article.updatedAt` differs |
| `token-scheme-required` | only the `Token` scheme is accepted (the original takes the second word whatever the scheme) | caught (41 findings) | articles: 1 row(s) stored by express are not stored by axum after the same requests |
| `case-sensitive-routes` | the Express path matching layer is dropped: routes become case-sensitive and a trailing slash no longer matches | caught (30 findings) | GET /API/Tags (limit=0) returns 404 on axum; express returns 200 |
| `cors-header-dropped` | responses no longer carry Access-Control-Allow-Origin | missed | the comparison reads status, content type, www-authenticate, allow and location only; CORS headers are not compared |
| `negative-limit-clamped` | a negative or unparsable limit is clamped to 0 instead of reaching Postgres | caught (2 findings) | GET /api/articles (limit=-1) returns 200 on axum; express returns 500 |
| `count-distinct` | articlesCount counts distinct articles instead of the original's article-tag rows | caught (8 findings) | GET /api/articles: value of `articlesCount` differs |
| `password-guard-fixed` | PUT /api/user without a password keeps the old hash (the original always hashes and fails with 500) | caught (36 findings) | users.email: 2 row(s) with values that do not match /@/ in axum, 1 in express |
| `favorite-without-lookup` | favoriting inserts without looking for the pair first, so a second favorite hits the primary key | caught (2 findings) | POST /api/articles/{{slug}}/favorite (Authorization uses the scheme Bearer) returns 500 on axum; express returns 200 |
| `unauthorized-403` | a missing login answers 403 instead of 401 | caught (66 findings) | POST /api/articles returns 403 on axum; express returns 401 |
| `comment-delete-any-author` | any logged-in user can delete someone else's comment | caught (2 findings) | DELETE /api/articles/{{slug}}/comments/{{cid}} returns 200 on axum; express returns 403 |
| `password-stored-plain` | the password is stored without hashing | caught (3 findings) | POST /api/users/login returns 422 on axum; express returns 200 |
| `method-not-allowed-405` | Axum's 405 for a known path with another method is kept (Express answers 404) | caught (12 findings) | DELETE /api/profiles/%E0%A4%A (DELETE on a GET route) returns 405 on axum; express returns 500 |
| `article-delete-any-author` | any logged-in user can delete any article | caught (19 findings) | articles: 1 row(s) stored by express are not stored by axum after the same requests |

## The Rust build in CI

`proof.json` names `Cargo.lock` as `buildCache`; `rig/Dockerfile.new` builds the dependencies in their own layer.
Measured on hosted runners: cold build of the port image 67 s (run 49972965763); same `Cargo.lock`, cache restored in 3 s, build 38 s (run 49974437263); after a change to `Cargo.lock` the fallback key restores in 6 s and the build takes 81 s (run 49976157436), slower than cold, because most cached layers no longer apply. The workflow therefore restores the exact key only: a changed `Cargo.lock` builds cold (67 s).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `express-to-axum`; the seeded defects: workflow "API
seeded defects (hosted)", same `pair`. Locally, with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-axum out
node scripts/api-proof/mutants.mjs examples/api-express-to-axum --rwa-args "--noise-runs 0"
cd examples/api-express-to-axum/port && cargo test      # the JavaScript-semantics unit tests (V8 table, jwt, numbers)
```

The original is cloned at run time from its pinned commit (`pins.env`, MIT, never vendored), as is the spec repo.

## Limits

One API shape, JSON only, one database engine on both sides. CORS headers are compared since the Go lane's header list was adopted. No side effects were captured (neither backend sends mail or
calls a webhook). The access matrix ran `GET` endpoints only. Not covered: request bodies with `Content-Encoding`,
JSON numbers beyond 2^53 echoed back (the port prints them in exponent form), lone UTF-16 surrogates in strings (the
port stores U+FFFD), query keys given as arrays for `tag` and `author`, and `PUT /api/user` with `id`, `createdAt` or
`updatedAt` keys (the original writes them to the model; the port ignores them). Nothing here says Axum is faster or
better than Express; no load was measured.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, copyright the RealWorld authors).
