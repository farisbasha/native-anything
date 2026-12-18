---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-rails-to-axum/port/src/main.rs
---
# Rails routing and rescue_from in Axum

Rails answers a request it cannot serve in four ways, and the Axum router has one. Route by hand in one fallback
service. The route table itself (member routes first, `new` and `edit` as routes) is `rails-to-express/routing.01` to
`routing.05`; this file says how it lands in Axum.

| id | Rails | Axum | Why |
|---|---|---|---|
| routing.01 | `resources`, member routes, the `*path` catch-all and the web app's routes, matched in order | `Router::new().fallback(dispatch)`: one handler walks a static table of (methods, pattern, action or none) | Axum's matchit router cannot express "same path, action missing" (the 404 page) next to "no route" (`ResourceNotFound`) and a single-segment user page (an empty 404). |
| routing.02 | `params` is parsed when an action first reads it | parse lazily in the request context; look the token up (`before_action`) before anything reads the body | A request with a bad token and a body that is not JSON answers Doorkeeper's 401, not the 400 page. |
| routing.03 | `rescue_from` in `Api::V3::ApplicationController` and `ActionDispatch::PublicExceptions` | one error enum (`Unauthorized`, `ParamMissing`, `RecordInvalid`, `AccessDenied`, `NotFound`, `BadRequest`, `Server`) rendered in one place | Every handler returns `Result`, and `?` carries a database error to the 500 page. |
| routing.04 | `public/404.html`, `500.html` byte for byte; JSON `{status, error}` when `Accept` names JSON | `include_str!` the copied pages into the binary | The pages are the answer for a client without `Accept: application/json`. |
| routing.05 | ActiveSupport JSON escapes `&`, `<`, `>`, U+2028, U+2029 | a `serde_json` formatter that writes them as `\uXXXX`; `preserve_order` keeps jbuilder's key order | Raw bodies match byte for byte. |
| routing.06 | `doorkeeper_authorize!` called inside an action renders the 401 and the action goes on | run the rest of the action, then answer the 500 page (`DoubleRenderError`) | `POST /topics/:id/replies` with a bad token stores the reply (`rails-to-express` D10). |

Calibrated: Rails 8.0.3, axum 0.8.9.
