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

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- TODO(pack)

## Not turned into rules

- TODO(pack) entries that are one-off quirks of this application, and why they stay here
