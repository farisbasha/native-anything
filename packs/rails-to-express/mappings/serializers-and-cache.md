---
when: phase=port|fix, mode=api, area=resources|data
level: should
check: review
evidence: examples/api-rails-to-express/port/src/serializers.ts
---
# jbuilder views, JSON format and fragment caching

| id | Rails | Express | Why |
|---|---|---|---|
| render.01 | `json.call(record, :id, :title, ...)` | One function per partial that builds the object in the same key order | JSON key order is part of the response. Read the partial top to bottom. |
| render.02 | `json.user do json.partial! "user", user: u end` with no user | Leave the key out | A block that produces nothing leaves no key. `json.mention nil` writes a null on purpose; do not confuse the two. |
| render.03 | `json.meta @meta` with `@meta` unset | `"meta": null` | Instance variables default to nil. The `users` index view has no `meta` line at all. |
| render.04 | ActiveSupport JSON | Escape `<`, `>`, `&`, U+2028 and U+2029 as `<` and so on | Rails escapes them by default (`escape_html_entities_in_json`). |
| render.05 | `created_at` as JSON | UTC, three fractional digits, cut not rounded, suffix `Z`: `2026-12-01T10:00:00.000Z` | `meta.time` of `/hello` is `Time.now` printed with `+00:00` instead. |
| render.06 | `json.cache! ["v1.1", user, defined?(detail)]` | A map keyed by record, flags and the `updated_at` in microseconds | A change that does not touch `updated_at` (counter columns written with `update_all`, `read_at`) is invisible while the fragment is cached. The port keeps that staleness on purpose. |
| render.07 | Abilities and `email` printed inside a cached fragment | Build them inside the cached function too | The first viewer decides what every later viewer sees until `updated_at` moves. Copy it. |
| render.08 | Redis as the cache store | Process memory in the port; `rig.sh reset new` restarts the container, `reset old` flushes Redis | Both sides start every replay with an empty cache. |
| render.09 | `enum :grade, { ban: -1, normal: 0, excellent: 1 }` | Store the integer, print the name | The API prints `"normal"`; `excellent` is also printed as `1` or `0` on its own key. |
| render.10 | `json.hits topic.hits.to_i` | Always `0` | The counter lives in Redis and the API never increments it. |
| render.11 | Delegated values (`node_name`) | Read them at render time | `node_name` is a join, not a column. |

Evidence: [serializers.ts](../../../examples/api-rails-to-express/port/src/serializers.ts), [rails.ts](../../../examples/api-rails-to-express/port/src/rails.ts),
[unit tests](../../../examples/api-rails-to-express/port/test/port.test.ts), [the proof report](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).
