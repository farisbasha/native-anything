# Port log: rails-to-go

Written while porting. Each time the original surprised me, the pack was silent or wrong, or a proof run found a
difference, one entry. Entries that will happen again become rules (card `harness/contrib/pack/3-port.md`). Nothing
was built or run on a maintainer's machine: every build, unit test and proof ran on GitHub-hosted runners (workflow
"API proof (hosted)", the run ids below), so there is no local loop and no stand-in.

## What I read

- `packs/rails-to-axum` and `packs/rails-to-express` (the same original, proven), and the Axum port of this original
  in full (`examples/api-rails-to-axum/port/src`: main, ctx, frame, params, rails, db, oauth, models, routes, topics,
  views, markdown, schema), which was the map for each handler's order; its rig, patches, seed and config, which this
  proof copies.
- `packs/laravel-to-go` and `packs/express-to-go` (Go targets), `examples/api-laravel-to-go` (Dockerfile, go.mod),
  `docs/api-proofs.md`, `harness/contrib/pack-api.md`.
- Ruby China at the pin, to check the map against the original: `app/controllers/api/v3/application_controller.rb`,
  `topics_controller.rb`, `users_controller.rb`, `app/models/ability.rb`, the jbuilder partials `_topic`, `_user`,
  `_reply`. The filter order, the `rescue_from` bodies, `optional!` and `requires!`, the ability rules and the key
  order agree with the port. Not read line by line: the models' callbacks and the Markdown pipeline, for which the port
  follows the Axum and Express ports and their proofs.

## Log

1. **RE2 has no backreference and no lookaround.** The Markdown subset's patterns for inline code, strong,
   strikethrough and emphasis use `\1`, `(?=` and `(?!` (the Axum port runs them with `fancy-regex`). Go's `regexp`
   cannot, so each is a scanner that tries the same start positions in the same order (`port/src/markdown.go`), with
   the Axum port's unit cases and a few more in `port/src/port_test.go`. Go's `\s` is ASCII only, so the Unicode
   White_Space set is spelled out. Rules `markdown.01`, `markdown.02`.
2. **`http.ServeMux` would answer for Rails.** It cleans paths with a 301 and writes its own 404 and 405 texts; Rails
   has four different "no action" answers in a fixed order. One front `http.Handler` walks the original's route table,
   reads `r.RequestURI` as sent, and recovers a panic into the 500 page. Rules `routing.01`, `routing.02`,
   `routing.04`.
3. **Ordered values.** The views write jbuilder's key order, `inspect` prints a Hash's order and `5.0` as `5.0`; a
   `map[string]any` and `float64` keep neither. Values are an ordered `*Obj`, `json.Number`, `int64` and `[]any`
   (`port/src/val.go`), and the encoder writes a nil slice as `null`, as `encoding/json` does, so every list starts
   with `make`. Rules `json.01`, `json.02`.
4. **database/sql flattens the columns.** The views read `select *` rows by name, including `integer[]` columns and
   timestamps with microseconds (the fragment versions). Before any port file the pre-registration named the pgx
   native interface instead (`rows.Values()` keeps each PostgreSQL type, Go slices bind to array parameters). Rules
   `data.01` to `data.03`.
5. **No module resolution on the porting machine.** `go.sum` cannot be written without downloading modules, so the
   port uses exactly the module set of `examples/api-laravel-to-go` (pgx 5.13, x/crypto 0.62), whose `go.sum` it
   copies; `go vet` and the unit tests run inside the image build. Not a rule: a constraint of this run.
6. **The first hosted build said nothing** (run 50420533410): the rig builds with `docker build -q`, which hides the
   compiler. The build now prints its steps (`--progress=plain`), which the rig keeps: a planted defect that does not
   compile then says why in the defect run's log.
7. **Second hosted build** (run 50421851750): `go vet` clean and everything compiles; one unit test of mine failed
   because the expected text had lost its `<` escapes on the way into the file. The test now spells its
   backslashes. Not a rule.
8. **First run against Ruby China, without probes** (run 50422335968, `--no-probes --noise-runs 0`): 384 of 384
   (277 requests, 99 access rows, 8 tables), no finding. The port's log shows the original's own 500s reproduced
   (91 negative `OFFSET`/`LIMIT`, 74 `DoubleRenderError`, 38 `to_sym` of a missing `type`), and no panic.
9. **Full run** (run 50423900247, probes and the noise floor): 953 of 953 (846 requests, 99 access rows, 8 tables),
   noise floor 0 of 846, no waiver; every behaviour header and cookie of #502 matched on the first try, because the
   header layers (`port/src/frame.go`) were written from rails-to-axum `headers.01` to `headers.07` before the run.
   Rules `headers.01` to `headers.03`.
10. **The unit tests stopped a planted defect at the build** (defect run 50423904270): `json-time-without-milliseconds`
    did not build, because `TestTimesAndJSON` ran in the image build and failed on the patched time format, so the
    runner reported an error, not a result. The defect table measures the judge, so the image now runs `go vet` only;
    the unit tests stay in `port/src/port_test.go` for `go test ./src`. Rule `done-when.04`.

## Turned into rules

- `markdown.01`, `markdown.02`: from entry 1
- `routing.01`, `routing.02`, `routing.04`: from entry 2
- `json.01`, `json.02`: from entry 3
- `data.01`, `data.02`, `data.03`: from entry 4
- `headers.01`, `headers.02`, `headers.03`: from entry 9
- `done-when.04`: from entry 10

## Not turned into rules

- Entry 5: a constraint of where this port was written, not of the pair.
- Entries 6 and 7: my rig setting and my test file.
- Entry 8: a result.
