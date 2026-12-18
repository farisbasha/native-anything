---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-rails-to-express/port/src/http/frame.ts
---
# Response headers: the original's Rack stack in the port

Which headers a Rails answer carries depends on how far into the Rack stack it was made. Every `ActionDispatch::Response` gets `default_headers` and passes Rack::ETag (`max-age=0, private, must-revalidate` on a 200/201 with a body, else `no-cache`, unless set); `render` (not `head`, not `response_body =`) adds `Vary: Accept` when `should_apply_vary_header?`; `ShowExceptions`/`PublicExceptions` pages get none of these; rack-cors, first in the stack, appends `Origin` to `Vary` on every answer of a resource path and answers preflights itself (source: actionpack 8.0 `abstract_controller/rendering.rb`, `http/mime_negotiation.rb`, rack 3 `Rack::ETag`, rack-cors 3.0 `lib/rack/cors.rb`). This is how the port applies it. every writer calls `answeredBy(res, kind)`; `railsFrame` wraps `res.writeHead` and applies the layers when the headers go out, as a Rack middleware sees the response.

| id | Rails 8.0 / Rack 3 / Doorkeeper / rack-cors 3.0 | Port | Why |
|---|---|---|---|
| headers.01 | default headers on every `ActionDispatch::Response`, none on the `PublicExceptions` pages | kinds `rendered` and `head` get the five headers, `exception` none | The hosted re-judge of #502 (run 50185308964) showed `x-frame-options`, `x-content-type-options`, `referrer-policy` missing on 748 answers; the 70 exception pages have none. |
| headers.02 | Rack::ETag: `max-age=0, private, must-revalidate` on a 200/201 with a body, `no-cache` otherwise, own `Cache-Control` kept | the same rule on `rendered` and `head` answers; the weak ETag is not sent (not compared; conditional GET is not ported) | `cache-control` differed on 737 answers. |
| headers.03 | `render` adds `Vary: Accept` (`should_apply_vary_header?`); Doorkeeper's 401 is a `head`, and its errors for a missing or unknown grant type are written with `response_body =` | `Vary: Accept` only for `rendered`, with the same `Accept`/`format` test | `vary` differed on 817 answers: `Accept, Origin` on rendered answers, `Origin` on the rest. |
| headers.04 | Doorkeeper::OAuth::ErrorResponse: `Cache-Control: no-store` on its 401 and token errors | set on those answers | part of the 737 `cache-control` differences. |
| headers.05 | rack-cors first in the stack (config/initializers/cors.rb: `origins "*"`, `/api/*`, `/oauth/*`): `Vary: Origin` appended on those paths always; preflight answered before the app; `Access-Control-*` with an `Origin` | applied last, on every kind; a preflight is answered before the router | The corpus sends no `Origin`; the preflight and `Access-Control-*` cases are ported from rack-cors 3.0, not proven. |
| headers.06 | the password grant runs `resource_owner_from_credentials` (`warden.logout(:user)`): the cookie store writes `_homeland_session` back (`expire_after: 90 days`, HttpOnly, SameSite=Lax); the web app's ApplicationController sets `cookies.signed[:user_id]` before `UsersController#show` | `oauthError(..., rendered)` and `sessionCookie(res)` before the credentials are checked; the web 404 sets `user_id`; both values are opaque tokens (the port keeps no session and signs nothing) | `cookie:_homeland_session` differed on 20 token requests and `cookie:user_id` on the unknown-route probe. |
| headers.07 | the web app's last route `match "*path", to: "home#error_404"` takes every path outside `/api` that no other route takes (for example `DELETE /oauth/token`, whose route is POST only); `render_optional_error_file` answers a JSON client with `render body: nil`: 404, empty, `text/plain; charset=utf-8`, the app's headers and `Vary: Accept` | a JSON request to such a path answers that, as a rendered answer; the HTML error page a browser gets is not ported | Found by the 405 probe of pull request 503 (`DELETE /oauth/token`): the ports answered the PublicExceptions JSON page. |

Calibrated: Rails 8.0.3, Rack 3, rack-cors 3.0.0, Doorkeeper as the original's Gemfile.lock resolves it.
