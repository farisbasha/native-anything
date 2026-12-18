# Mappings and their evidence

This pack adds the Rust side to the Rails knowledge of `packs/rails-to-express`; read both. The sample is the JSON API
of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) (MIT) ported to Axum in
[examples/api-rails-to-axum](../../../examples/api-rails-to-axum).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | one fallback dispatcher, lazy params, the error enum, public pages, JSON escaping, the double render | [main.rs](../../../examples/api-rails-to-axum/port/src/main.rs), [ctx.rs](../../../examples/api-rails-to-axum/port/src/ctx.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 1 and 2 |
| [data.md](data.md) | rows as maps, timestamps, typed binds, integer arrays, the schema | [db.rs](../../../examples/api-rails-to-axum/port/src/db.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 3 and 4 |
| [render.md](render.md) | the fragment cache, omitted keys, recursive views | [views.rs](../../../examples/api-rails-to-axum/port/src/views.rs), [rails.rs](../../../examples/api-rails-to-axum/port/src/rails.rs) |
| [markdown.md](markdown.md) | the subset's patterns in Rust | [markdown.rs](../../../examples/api-rails-to-axum/port/src/markdown.rs), PORT-LOG entry 5 |
| [headers.md](headers.md) | the headers of each Rack layer (default headers, Rack::ETag, `Vary: Accept`, rack-cors), Doorkeeper's `no-store`, the session and `user_id` cookies | [port](../../../examples/api-rails-to-axum/port/src/frame.rs), hosted re-judge run 50185308964 (#502) |
