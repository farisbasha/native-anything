---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-rails-to-go/port/src/main.go
---
# Rails routing and rescue_from in a Go front handler

Rails answers a request it cannot serve in four ways (the 404 page for an action the controller lacks,
`ResourceNotFound` from the `/api/v3/*path` catch-all, an empty 404 for a single-segment user page of the web app, the
web app's own catch-all), and `http.ServeMux` has one of its own. The Rails side of each rule is
[rails-to-axum routing](../../rails-to-axum/mappings/routing.md) and [rails-to-express](../../rails-to-express/mappings);
these rows say how it lands in Go.

| id | Rails | Go | Why |
|---|---|---|---|
| routing.01 | `resources`, member routes, the `*path` catch-all and the web app's routes, matched in order | one `http.Handler` walks a static table of (methods, anchored pattern, action or none); no `http.ServeMux` | ServeMux cleans paths with a 301, answers its own `404 page not found` text and 405, and cannot say "same path, action missing" next to "no route" (planted defect `api-404-plain-text`). |
| routing.02 | `params` is the query (Rack's nested parser), the body by its media type, then the route's own parameters, parsed when an action first reads it | read `r.RequestURI` and the body yourself; parse lazily in the request context, after the token lookup | `r.URL.Query()` and `ParseForm` know nothing of `a[]=` or `a[b]=`, decode `+` and `%` differently, and an eager parse turns a bad-token request with a broken body into the 400 page. |
| routing.03 | `rescue_from` in `Api::V3::ApplicationController`, Doorkeeper's 401, `ActionDispatch::PublicExceptions` | one error type with a kind (`unauthorized`, `paramMissing`, `recordInvalid`, `accessDenied`, `notFound`, `badRequest`, `server`) rendered in one place, with the stack layer it answers from | Every handler returns `error`; a database error falls through to the 500 page, as an unrescued ActiveRecord error does. |
| routing.04 | ShowExceptions turns any exception into the 500 page | `recover()` in the front handler answers that page | A Go panic would otherwise close the connection without an answer. |
| routing.05 | `doorkeeper_authorize!` called inside an action renders the 401 and the action goes on | run the rest of the action, then answer the 500 page (`DoubleRenderError`) | `POST /topics/:id/replies` with a bad token stores the reply (rails-to-axum routing.06). |

Calibrated: Rails 8.0.3, Go 1.26 net/http.
