---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: packs/rails-to-axum/mappings/headers.md
---
# Response headers: the original's Rack stack in a Go front handler

Which headers a Rails answer carries depends on how far into the Rack stack it was made: the controllers' answers get
Rails' default headers and Rack::ETag's `Cache-Control`, `render` adds `Vary: Accept`, the `PublicExceptions` pages get
none of these, and rack-cors (first in the stack) appends `Origin` to `Vary` on every answer of a resource path. The
Rails side is [rails-to-axum headers](../../rails-to-axum/mappings/headers.md), proven for the same original by its
ledger run 50338706561 (953 of 953). These rows say where a Go port puts it.

| id | Rails 8.0 / Rack 3 / rack-cors 3.0 | Go | Why |
|---|---|---|---|
| headers.01 | every answer is made somewhere in one Rack stack | each handler returns its answer with the layer it came from (rendered, head, exception); one front `http.Handler` adds the headers of that layer and then rack-cors' `Vary: Origin` | Middleware set around the route handlers misses the answers the front handler makes itself (unknown routes, the 404 pages). |
| headers.02 | Rack::ETag: `max-age=0, private, must-revalidate` on a 200 or 201 with a body, `no-cache` otherwise, an own `Cache-Control` kept | computed from the status and the body length before `WriteHeader` | net/http sends no `Cache-Control` at all. |
| headers.03 | `render json:` sends `application/json; charset=utf-8`; `head` sends what the request asked for or none | set `Content-Type` on every answer before `WriteHeader`, and an empty value where Rails sends none | net/http sniffs a missing type (`text/plain; charset=utf-8`) and the proof compares it. |

Calibrated: Rails 8.0.3, Rack 3, rack-cors 3.0.0 (the original's Gemfile.lock).
