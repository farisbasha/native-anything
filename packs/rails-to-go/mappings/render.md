---
when: phase=port|fix, mode=api, area=render|cache
level: must
check: G16
evidence: examples/api-rails-to-go/port/src/views.go
---
# jbuilder views and json.cache! in Go

The keys of each partial are [rails-to-express](../../rails-to-express/mappings) `serializers-and-cache`; this file
says what the cache means for a Go port.

| id | Rails | Go | Why |
|---|---|---|---|
| render.01 | `json.cache! [version, record, detail]` keeps a fragment in Redis while the record's `updated_at` is the same, even when a counter changed without a touch | a mutex-guarded map in the process, keyed by name, id and flags, holding the version and a copy of the object; the rig restarts the port whenever it empties the original's Redis | Rendering fresh every time shows counters the original does not show until the next touch. |
| render.02 | what sits inside the cached block (a user's abilities and e-mail, a topic's user) is cached with it; `hits` and a topic's abilities are written after it | copy the cached object, then set the keys that live outside the block | Setting them on the cached object itself would change the next answer. |

Calibrated: jbuilder as the original's Gemfile.lock resolves it.
