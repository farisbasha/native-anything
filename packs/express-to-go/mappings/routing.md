---
when: phase=port|fix, mode=api, area=global|routing|auth
level: should
check: review
evidence: examples/api-express-to-go/port/src/main.go
---
# Express to Go: routing, middleware, auth and CORS

How Express 5 routing, `cors()`, the token middleware and the error handler map to the Go standard library.
"Seen in" names the request or seeded defect that shows each row.

| id | Express 5 | Go (`net/http`) | Why | Seen in |
|---|---|---|---|---|
| routing.01 | routes tried in registration order, literal parts case-insensitive, one optional trailing slash | one handler with an ordered route table; compare literals with `strings.EqualFold` | `ServeMux` is case-sensitive and treats `/tags/` as another pattern. | `edge/41`, `edge/42` |
| routing.02 | `:param` is decoded with `decodeURIComponent`; a bad escape is "Failed to decode param '...'" (500) | `url.PathUnescape`, then `utf8.ValidString` | `PathUnescape` accepts bytes that are not UTF-8. | `edge/45` |
| routing.03 | a malformed `%` in the path reaches the router | wrap the listener: rewrite the bad `%` to `%25` and pass the target as sent in a header only the port sets | Go's `net/http` answers such a request line with its own 400 before any handler. | `edge/45`; entry 8 |
| routing.04 | `app.get("/*any")` answers GET and HEAD with the app's JSON 404; other methods get Express's HTML page "Cannot METHOD /path" | the same two answers, HTML escaped, with `Content-Security-Policy` and `X-Content-Type-Options` | Two different 404s for one unknown path. | probes `unknown-route`, `method-unsupported`; defect `html-404-as-json` |
| routing.05 | HEAD runs the GET route | run it, drop the body | | `edge/52` |
| routing.06 | `cors()` first: every response gets `Access-Control-Allow-Origin: *`; every OPTIONS is a 204 with the method list, `Vary: Access-Control-Request-Headers` and the requested headers echoed | set them before routing | OPTIONS never reaches a route. | `cors/01` to `cors/05`; defect `cors-preflight-vary-missing` |
| routing.07 | `express.json()` runs before routing, so a bad body is a 500 even on an unknown route | parse the body before matching | | probes `body-bad-json` |
| auth.01 | `authorization.split(" ")[1]`, any scheme, an empty header is anonymous | `strings.Split(h, " ")[1]`; a missing second word is "Token missing or malformed" | `Bearer` works like `Token`. | `edge/48`, `edge/51`; probes `auth-wrong-scheme` |
| auth.02 | `jwt.verify` (jsonwebtoken 9): "jwt malformed", "invalid token", "invalid signature", "invalid algorithm" | `jwtVerify` with the same checks in the same order | The texts are the 500 bodies. `alg: none` is "jwt signature is required". | `edge/49`, `edge/50`; probes `auth-garbage` |
| auth.03 | the user is found by the email in the token | look up by the token's email; none is 404 "User not found " | After an email change the old token finds nobody. | `edge/53`, `edge/54` |
| auth.04 | `jwt.sign({ username, email })` with `iat`; undefined fields dropped | HS256, `{"username","email","iat"}` | Tokens are masked by the comparator; only validity matters. | every authenticated request |
| errors.01 | the error handler: the app's own errors 401, 403, 404, 422 with `{"errors":{"body":[message]}}`; everything else 500 with `error.message` | `appError` for the app's errors, any other error is a 500 with its message | A library's ValidationError is not the app's: it is a 500. | defects `error-envelope`, `unauthorized-403` |

Evidence: [main.go](../../../examples/api-express-to-go/port/src/main.go), [rawtarget.go](../../../examples/api-express-to-go/port/src/rawtarget.go),
[jwt.go](../../../examples/api-express-to-go/port/src/jwt.go), [the port log](../proof/PORT-LOG.md). Versions: Express
5.2.1, cors 2.8.6, jsonwebtoken 9.0.3, Go 1.26 (**calibrated**).
