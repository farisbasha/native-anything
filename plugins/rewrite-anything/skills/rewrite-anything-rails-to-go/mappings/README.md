# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a port log entry, a file of the port or an upstream page.
The mapping files come with the port, from its port log. The Rails side of each rule is in
[rails-to-express](../../rails-to-express/mappings) and [rails-to-axum](../../rails-to-axum/mappings), proven against
the same original.

| Mapping | What it covers | Evidence |
|---|---|---|
| [headers.md](headers.md) | the headers of each Rack layer in a Go front handler: default headers, Rack::ETag's `Cache-Control`, `Vary: Accept`, rack-cors' `Vary: Origin`, the media type | [rails-to-axum headers](../../rails-to-axum/mappings/headers.md), its ledger run 50338706561 |
