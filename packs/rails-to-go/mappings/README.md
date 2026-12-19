# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a port log entry, a file of the port or an upstream page.
The mapping files come with the port, from its port log. The Rails side of each rule is in
[rails-to-express](../../rails-to-express/mappings) and [rails-to-axum](../../rails-to-axum/mappings), proven against
the same original.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | one front handler with the original's route table, lazy params from the raw request, the error kinds, panics, the double render | [main.go](../../../examples/api-rails-to-go/port/src/main.go), [routes.go](../../../examples/api-rails-to-go/port/src/routes.go), [PORT-LOG](../proof/PORT-LOG.md) entry 2 |
| [json.md](json.md) | ordered values and number literals, nil slices, ActiveSupport times, omitted keys, escapes | [val.go](../../../examples/api-rails-to-go/port/src/val.go), [PORT-LOG](../proof/PORT-LOG.md) entry 3, planted defects |
| [data.md](data.md) | rows through the pgx native interface, timestamps, array binds, callbacks in order, dirty updates | [db.go](../../../examples/api-rails-to-go/port/src/db.go), [topics.go](../../../examples/api-rails-to-go/port/src/topics.go), [PORT-LOG](../proof/PORT-LOG.md) entry 4 |
| [render.md](render.md) | `json.cache!` fragments in process memory, keys inside and outside the block | [views.go](../../../examples/api-rails-to-go/port/src/views.go), [rails.go](../../../examples/api-rails-to-go/port/src/rails.go) |
| [auth.md](auth.md) | Doorkeeper's token lookup, Devise's bcrypt with the pepper, the password grant's order and session cookie | [oauth.go](../../../examples/api-rails-to-go/port/src/oauth.go), [ctx.go](../../../examples/api-rails-to-go/port/src/ctx.go) |
| [markdown.md](markdown.md) | scanners for the patterns RE2 cannot run, Unicode `\s` | [markdown.go](../../../examples/api-rails-to-go/port/src/markdown.go), [PORT-LOG](../proof/PORT-LOG.md) entry 1 |
| [headers.md](headers.md) | the headers of each Rack layer in a Go front handler: default headers, Rack::ETag's `Cache-Control`, `Vary: Accept`, rack-cors' `Vary: Origin`, the media type | [rails-to-axum headers](../../rails-to-axum/mappings/headers.md), its ledger run 50338706561 |
