---
when: phase=scaffold|port|fix, mode=api, area=global|routing|query
level: must
check: G16
evidence: examples/api-express-to-axum/port/src/express.rs
---
# Express to Axum: what Express did before the handler

Express answers many requests before a handler runs, and Axum's defaults answer them differently. Rebuild these
layers first, in the original's middleware order. Evidence: the port, the `quirks/` requests of
`examples/api-express-to-axum/express-vs-axum.api.json`, the first local run (432 of 436, four `allow` findings).

| id | Express | Axum | Why |
|---|---|---|---|
| routing.01 | `app.use(express.json())` | a `from_fn` layer before routing: read only `application/json` bodies that have a body, a utf-* charset, 100 kb; an empty body is `{}`; store `Option<serde_json::Value>` as an extension | `Json<T>` answers 415, 400 or 422 with its own text before the handler. Express hands the handler `undefined`, and the handler's TypeError decides the answer. |
| routing.02 | body-parser strict mode | a top-level value that is not `{` or `[` fails with JSON.parse's text for the first character, rebuilt the way body-parser rebuilds it | `null` answers 500 `Unexpected token 'n', "null" is not valid JSON` (10 probes). |
| routing.03 | routes match case-insensitively and ignore one trailing slash | a `MapRequestLayer` around the `Router` that finds the first Express route for the method and rewrites the path to its spelling, parameters untouched | Axum matches bytes: `GET /API/Tags` and `/api/tags/` are 404 (`quirks/01`, `quirks/02`; seeded defect `case-sensitive-routes`). |
| routing.04 | `router.get("/feed")` before `router.put("/:slug")` | give the static route the parameter route's other methods, and read the parameter from the path segment, not `Path` | Axum takes the static path for every method and answers 405; Express falls through to `/:slug` with slug `feed` (`quirks/03`). |
| routing.05 | `app.get("/*any", 404 JSON)`; other methods reach Express' HTML page | one handler for `.fallback` and `.method_not_allowed_fallback`, then remove the `Allow` header in an outer layer | Axum still sets `Allow` in the method-not-allowed fallback; Express never sends it. Seeded defect `method-not-allowed-405`. |
| routing.06 | `req.params` through `decodeURIComponent` | a `Seg<N>` extractor that decodes segment N; failure is 500 `Failed to decode param '<raw>'` | `Path` rejects with 400 and its own text (`quirks/08`). Express decodes as soon as a route's path matches, before the method: the fallback must do the same (PORT-LOG 14). |
| routing.07 | the order body parser, parameter decoding, `verifyToken`, handler | list the extractors in that order: `Seg`, then the auth extractor, then the body extension | An unauthenticated `PUT` with bad JSON is 500, not 401 (probes `body-bad-json` on `/api/articles/some-slug`). |
| routing.08 | `req.query` (Express 5: node `querystring`) | parse the raw query yourself: a repeated key is an array, an invalid escape is kept | `Query<T>` keeps one value or rejects; `?limit=1&limit=2` is `parseInt("1,2")` in the original (`quirks/10`). |
| routing.09 | `cors()` | a layer: `Access-Control-Allow-Origin: *` on every answer, every `OPTIONS` ends with 204 | The original ends every `OPTIONS`, preflight or not (`quirks/16`). The proof does not compare CORS headers: seeded defect `cors-header-dropped` is a recorded miss. |
| routing.10 | `res.json` sets a weak `ETag` and answers a fresh conditional GET with 304 | compute the same tag (hex length, 27 characters of the base64 SHA-1) and check `If-None-Match` unless `Cache-Control: no-cache` | Clients that cache keep working, with the tags they hold. The proof cannot reach it (its HTTP client forces `no-cache`): checked with `curl` against both sides and a unit test. |

Calibrated: Express 5.2.1, body-parser 2, axum 0.8.9, Node 22.
