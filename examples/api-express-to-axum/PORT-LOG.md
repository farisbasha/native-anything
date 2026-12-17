# Port log: Express to Axum

Where the guidance available before this port (the `stacks/rust` playbooks and `packs/express-to-fastify`, the gold
backend pack) was wrong or silent, what the run showed, and the rule of `packs/express-to-axum` it became. Each entry
cites what was opened: the original's exchanges (`exchanges/old.jsonl` of the hosted express-to-fastify run, the same
original and corpus), its Sequelize query log, Node's own error texts, or a run of this port.

## Before the first line

1. **Silent: the 500s are the API.** 107 of the original's 419 answers are 500s whose body is a JavaScript, Postgres,
   jsonwebtoken or bcrypt message (counted in `old.jsonl`). The Fastify pack never needed this (it kept the same
   JavaScript). Rules `errors.02` to `errors.06`, `json.01`.
2. **Wrong for this pair: `stacks/rust` `setup.05` (name fields with serde attributes).** Typed response and request
   structs change answers: a typed body refuses `{"username":12345}`, where the original answers 422
   `Email already exists.. try logging in` (probe `field-wrong-type-user-username`). The port reads `serde_json::Value`
   and writes keys literally. Rules `json.01`, `json.03`. Seeded defects `null-bio-dropped`,
   `followers-count-snake-case`.
3. **Silent: row order.** `GET /api/articles/:slug` answers `tagList: ["Test Tag","flow"]` after a create that sent
   `["flow","Test Tag"]` (`flow/07`, `flow/09`): Sequelize's include has no `ORDER BY`. The port sends the SQL of the
   query log. Rule `data.02`.
4. **Silent: the count.** `articlesCount` is 2 with one article listed (`articles/03`): `findAndCountAll` counts
   article-tag rows. Rule `data.04`, seeded defect `count-distinct`.
5. **Silent: partial writes.** `comments/02` answers 500 `tagList is not iterable` after `Article.create` ran, and
   `flow/11` then answers 500 `toAppend.hasFollower is not a function` because the list reaches that author-less
   article. Rule `data.07`, `keep.01`, `keep.02`, seeded defect `rollback-on-tag-failure`.
6. **Silent: limit arithmetic.** The query log shows `LIMIT NaN OFFSET NaN` for `limit=abc` and `LIMIT 3 OFFSET -3`
   for `offset=-1`; Postgres raises the texts the original answers. Rule `data.05`, `data.06`.
7. **Silent: jsonwebtoken's check order.** `abc.def.ghi` is `invalid token` (28 requests), a token with no dots is
   `jwt malformed` (`auth/20`). Rule `auth.03`.

## Writing it

8. **Found by a unit test: stack overflow.** A body nested 10,000 levels parsed (the parser is iterative) but dropping
   the `Value` overflowed the 2 MiB test thread (`fatal runtime error: stack overflow`). A 100 kB body can nest 51,200
   levels, so the server builds its runtime with a 64 MiB thread stack and the test runs on such a thread. Rule
   `build.04`.
9. **Checked against Node, not guessed: JSON.parse texts.** 46 inputs, their results or V8 messages, generated with
   Node 22.24 (`port/src/testdata/v8json-cases.json`); the parser's unit test reads the table. Two first guesses were
   wrong (`Unexpected non-whitespace character after JSON` has no extra "in JSON"; node's `querystring` turns a broken
   escape into U+FFFD). Rule `errors.06`, `routing.08`.

## Running it

10. **First local run: 432 of 436, four low findings, one cause.** Axum's `method_not_allowed_fallback` answers with our
    404 but still sets `Allow` (`DELETE /api/articles`: `allow: GET,HEAD,POST`). Express sends no `Allow`.
    `stacks/rust` `setup.03` says to set `.fallback`; it is silent on the 405 path. Rule `routing.05`, seeded defect
    `method-not-allowed-405`. The next run: 436 of 436.
11. **Found by a quirk request, not by the corpus: bcrypt's text.** The port answered a number as password with the
    hash function's text; node bcrypt's `compare` says `data and hash must be strings` (called on the original's own
    `node_modules`). Rule `errors.03`.
12. **Not reached by the shared corpus: Express' path matching.** No RealWorld request uses a mixed-case path, a
    trailing slash, `PUT /api/articles/feed` or a broken percent escape, so a port without the path layer passed. The
    `quirks/` requests of the config add them, answered by the original as recorded. Rules `routing.03`,
    `routing.04`, `routing.06`, seeded defect `case-sensitive-routes`.
13. **Not reached by the shared corpus: a second favorite.** Favoriting twice never happens in the corpus, so a port
    that inserts without looking first passed. `quirks/23` to `quirks/26` favorite and follow twice. Seeded defect
    `favorite-without-lookup`.

14. **Found by a probe of a quirk request: decoding comes before the method.** `DELETE /api/profiles/%E0%A4%A`
    (the probe `method-unsupported` of `quirks/08`) is 500 `Failed to decode param '%E0%A4%A'` in the original, not
    its HTML 404: Express decodes a route's parameters as soon as the route's path matches, before it checks the
    method. The port's fallback now checks the routes' paths first (521 of 522, then 522 of 522). Rule `routing.06`.

15. **Found by comparing headers with `curl`, not by the judge: `ETag`.** A header diff of both sides (200, 404, HTML 404,
    500, `OPTIONS`) showed one difference: the port sent no `ETag`, so a conditional GET got 200 where the original
    answers 304. The port now computes Express' tag (equal to the original's for `{"tags":[]}`). Rule `routing.10`.

16. **Found by Dependabot after the merge: `rsa` in the lock file.** Alert #78 (medium) named `rsa` in
    `port/Cargo.lock`. Nothing builds it (`cargo tree -i rsa --target all` printed nothing); it is there because the
    `sqlx` facade's weak optional features record `sqlx-mysql` in the lock. Depending on `sqlx-core` and
    `sqlx-postgres` directly removed 28 packages from the lock and changed no other version; the local proof stayed
    522 of 522. Rule `build.07`.

17. **More requests from the Go lane, nothing new found.** The 60 `edge/` and 5 `cors/` requests of
    `examples/api-express-to-go/express-vs-go.api.json` and its header list (`vary` and the CORS response headers) were
    imported with `examples/adapters/config-requests`; the shared `flow/` requests are imported the same way instead of
    copied (they were byte-identical). First local run: 655 of 655, noise 0 of 630. The exchange files record only
    `content-type` (the engine writes only that one there), but the comparison reads the whole list; checked with `curl` on a
    preflight, where both sides send the same `Vary` and `Access-Control-*` headers. No new rule.

## What the judge does not see (recorded misses)

- CORS headers: compared since entry 17 (the Go lane's header list); `cors-header-dropped` is caught since then
  (hosted run 50025663310).
- `ETag` and 304: not compared, and the judge's HTTP client sends `Cache-Control: no-cache` with `If-None-Match`.
- Timestamp formats: missed in the first defect run (dates were masked whole); since #345 the mask keeps the shape,
  and `dates-without-millis` is caught (hosted run 49998996626).
