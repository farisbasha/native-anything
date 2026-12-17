# Port log: express-to-go

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done express-to-go` checks this file.

## What I read

- The original at 5e127d8: `backend/index.js`, `routes/*`, `controllers/*`, `middleware/authentication.js`,
  `middleware/errorHandler.js`, `helper/*`, `models/*`, `migrations/*`, `config/config.js`.
- Its dependencies as installed from its lockfile: body-parser 2.2.2 (`lib/types/json.js`: strict mode,
  `createStrictSyntaxError`), Sequelize 6.37.8 (`lib/sql-string.js` `escape`, postgres `addLimitAndOffset`), express 5.2.1,
  jsonwebtoken 9.0.3, bcrypt 6.0.0, cors 2.8.6.
- In this repository: `packs/express-to-fastify` (mappings, behaviour-to-keep), `examples/api-express-to-fastify` (config,
  rig), `packs/spring-to-go` (the Go target rules), `docs/api-proofs.md`, the `harness/contrib/pack/*` cards.
- The original's real answers: `exchanges/old.jsonl` of hosted run 49971433819 (express-to-fastify, 436 of 436), and a
  local run of the original against itself on this branch's config (436 of 436, noise 0 of 419).

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. The schema comes from `sequelize.sync({ alter: true })` at start, not from the migrations folder (they differ: the
  migrations have no `TagList`, `Favorites` or `Followers`). Evidence: `pg_dump -s` of the original's database after a
  local run. Done: the port creates exactly that schema.
- 2. The original lists its SQL through Sequelize: a local run with `log_statement=all` gave 64 statement shapes. The
  article list counts joined tag rows (`count("Article"."id")` over a left join to `TagList`), `limit` defaults to 3 and
  `offset` is multiplied by `limit`. Done: the port sends the same statements for lists, so order and counts agree.
- 3. Most 500 bodies are JavaScript or Postgres error texts: V8 `JSON.parse` messages (through body-parser's strict
  mode), `Cannot destructure property ...`, `tagList is not iterable`, `jwt malformed`, `invalid token`,
  `data and salt arguments required`, `column "nan" does not exist`. Evidence: hosted run 49971433819, 37 distinct
  error bodies. Done: the port reproduces the JS texts and lets Postgres produce its own.
- 4. An article posted without `tagList` is inserted before the tag loop throws, so it stays with `userId` NULL; every
  later list that includes it answers 500 `toAppend.hasFollower is not a function` (`flow/11-list-articles`). Done: the
  port inserts first and fails after, like the original.
- 5. The original's database host has no port setting (`config/config.js`), so a local run uses a Postgres served on a
  private Unix socket directory. Local setup only; not a rule.
- 6. JSON.parse messages: a Go parser written to V8's rules matched Node 22 on 31 bad inputs (`port/src/testdata/
  v8-json-errors.json`, `jsonparse_test.go`) after three fixes: end of input inside an object is still "Expected ...",
  a bad `\u` escape is reported at its first non-hex character, and the trailing-character message has no "in JSON".
- 7. First local run of the port (17 Dec, Mac, Postgres 17 on a socket, both sides native): fast loop 204 of 204, then
  the full run with probes and the noise floor 436 of 436, noise 0 of 419. Nothing to fix in the shared corpus; next,
  requests for what it does not reach (amendment 1).
- 8. Amendment 1's requests, run locally against the original: 263 of 268 (fast loop). Four causes. (a) Go's
  `net/http` answers a malformed `%` escape in the path with its own 400 before any handler; Express routes it and
  answers 500 "Failed to decode param '%E0%A4%A'" (edge/45). Hypothesis: only the request line is the problem. Change:
  a listener that rewrites the bad `%` to `%25` and passes the target as sent in a header the port sets
  (`port/src/rawtarget.go`). Result: matched. (b) `Article.create` and `Comment.create` answer with the values Postgres
  returns (`description: 4` comes back as `"4"`), while updates answer with the values as sent (edge/22, edge/38 vs
  edge/14, edge/37). Change: read RETURNING on create only. Result: matched. (c) bcrypt 6's compare says
  "data and hash must be strings" for a number (edge/11), not the hash message. Result: matched. (d) the CORS header
  on (a)'s answer followed from (a).
- 9. Full local run after entry 8: 570 of 570, noise 0 of 548 (probes on).
- 10. Seeded-defect preflight, local: one unmodified baseline out of 16 had a finding, `GET /api/articles` 500 on the
  port, 200 on the original. Measured: the port writes back-to-back articles 1 ms apart, the original at least 4 ms
  apart (average 328 ms) (`createdAt` gaps in both databases). Hypothesis: two articles with the same `createdAt` sort
  either way under `ORDER BY "createdAt" DESC`, so the page boundary takes the author-less article on one side only.
  Change: a millisecond clock that never repeats (`nowMillis`). Result: 12 baselines clean since, none failed. It is
  a measured cause, not a proven one: the failing run's exchanges were not kept.
- 11. With entry 10 fixed, the defect `pagination-default-limit` (default `limit` 20 instead of 3) had no finding:
  every list without a `limit` in the corpus shows at most one article or fails on both sides. Amendment 2 added four
  articles by one author and two lists of them; the defect is caught (`articles[3]`) and the baseline stays clean.
- 12. Full run after entry 11: local 576 of 576, noise 0 of 554; hosted run 49989836921 (branch, GitHub ubuntu runner,
  Docker) the same numbers.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- data.01: from entry 1
- data.02: from entry 2
- data.05: from entry 2
- data.06: from entry 2
- js.02: from entry 3
- js.03: from entries 3 and 6
- js.04: from entry 3
- data.11: from entry 4
- routing.02: from entry 8
- routing.03: from entry 8
- data.07: from entry 8
- js.12: from entry 8
- data.13: from entry 10
- per-unit.07: from entry 11
- pre-port.02: from entries 1 and 2

## Not turned into rules

- Entry 5 (the original's database config has no port setting): a quirk of this application's `config/config.js`,
  handled in the local setup only.
- Entry 7 and entry 9: results, not behaviour.
