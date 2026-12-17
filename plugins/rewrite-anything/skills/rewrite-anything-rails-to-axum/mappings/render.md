---
when: phase=port|fix, mode=api, area=resources|data
level: must
check: G16
evidence: examples/api-rails-to-axum/port/src/views.rs
---
# jbuilder and the fragment cache in Rust

The key-by-key rules are `rails-to-express/render.*`. These rows are what changes in Rust.

| id | Rails | Axum | Why |
|---|---|---|---|
| render.01 | `json.cache!` in Redis, shared by every request | one `static` map behind a `Mutex`, keyed by name, record id and flags, with the `updated_at` version | The staleness is the original's behaviour; a reset of the side restarts the binary and empties it. |
| render.02 | a partial that renders nothing leaves no key; `json.x nil` writes `null` | a `set` helper that skips `None` and `null`, and plain inserts for keys that print `null` | Two different answers; seeded defect `last-reply-login-missing-not-null`. |
| render.03 | views call each other recursively (a reply's `mention_topic` renders a topic) | `Box::pin` the recursive async call | An async fn cannot await itself without boxing; the compiler says so. |
| render.04 | `meta.time` of `/hello` is `Time.now` with `+00:00` | format it apart from `created_at` | The config ignores it; the shape still matters to clients. |

Calibrated: Rails 8.0.3, serde_json 1 (`preserve_order`).
