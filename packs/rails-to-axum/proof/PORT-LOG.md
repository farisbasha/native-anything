# Port log: rails-to-axum

Written while porting. Ruby China needs Ruby 3.4, PostgreSQL and Redis with an Alpine-only gem, so on this Mac the
local loop ran the Rust port's release build against the proven Express port of the same original
(`examples/api-rails-to-express/port`, 925 of 925 against Ruby China) as a stand-in, each with its own database in a
private PostgreSQL 17 and the rig's `seed.sql`. Those runs are marked "local, stand-in" and are never the evidence:
the hosted runs judge the port against Ruby China itself and are named by their id.

## What I read

- `examples/api-rails-to-express/port` in full (routes, ctx, params, oauth, ability, actions, topics, serializers,
  markdown, rails), its `MAPPING.md`, `patches/README.md`, `rig/rig.sh`, `rig/seed.sql`, and `packs/rails-to-express`
  (all mappings and the planted-defect note).
- The original's recorded answers in the ledger run 49965414706 (artifact `api-proof-rails-to-express`,
  `exchanges/old.jsonl`).
- Ruby China at the pin, after the port was written, to check it against the original rather than only its Express
  port: `app/controllers/api/v3/application_controller.rb` and `topics_controller.rb`, `app/models/ability.rb`, the
  jbuilder partials `_topic`, `_user`, `_reply` and the `topics`, `users` index views. The filter order, the
  `rescue_from` bodies, `optional!`, the ability rules and the key order agree with the port. Not read: the models'
  callbacks and the Markdown pipeline, for which the port follows the Express port and its 925 of 925 proof.
- `packs/django-to-axum`, `packs/spring-to-axum` and `stacks/rust/ARRIVING.md`.

## Log

1. **The Axum router cannot hold Rails' routes.** The original has four answers for a request it cannot serve (the 404
   page for an action the controller lacks, `ResourceNotFound` from the `*path` catch-all, an empty 404 for a
   single-segment path of the web app, Doorkeeper's 401), and the order of the table decides which. The port takes
   every request in one `fallback` handler and walks the original's table. Rule `routing.01`.
2. **Params are lazy.** Building `params` before the token lookup would turn a bad-token request with a broken body
   into the 400 page; the Express port reads them on first use, and so does this one. Rule `routing.02`.
3. **Rows as maps.** Ruby China's views read dozens of columns by name; the port fetches `select *` into a JSON map
   per row, converting each column by its PostgreSQL type, timestamps as text with six digits for the cache versions.
   Rules `data.01`, `data.02`, `data.04`.
4. **A boolean column needs a boolean bind.** The first draft of the topic update sent `lock_node` as text; sqlx sends
   typed parameters, so PostgreSQL would refuse it. Changed to a typed bind enum before the first run. Rule `data.03`.
5. **Lookaround in the Markdown subset.** The Express port's code-span and emphasis patterns use a backreference and
   lookahead, which the `regex` crate does not support; `fancy-regex` runs them as written. Rule `markdown.01`.
6. **First local, stand-in run: 384 of 384** without probes (277 requests, 99 access rows, 8 tables), then **925 of
   925** with the 541 generated probes. It says the port agrees with the Express port on this corpus, nothing more;
   the hosted run against Ruby China decides.
7. **The local reset script hung the first run** for 13 minutes: it waited for the port's socket to close with
   `lsof` after `kill`, and `lsof` did not see it go. It now waits on the saved PID. Not a rule: my script.

## Turned into rules

- `routing.01`: from entry 1
- `routing.02`: from entry 2
- `data.01`, `data.02`, `data.04`: from entry 3
- `data.03`: from entry 4
- `markdown.01`: from entry 5

## Not turned into rules

- Entry 6: a result, and only against a stand-in.
- Entry 7: a local script mistake.
