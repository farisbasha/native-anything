---
when: phase=port|fix, mode=api, area=errors|headers
level: must
check: G16
evidence: examples/api-express-to-hono/port/index.js
---
# Response headers: Express's defaults in the port

The general rule is `stacks/express` `keep.06`; this is how the port applies it. The original's own headers
(`cors()`: `Access-Control-Allow-Origin: *`) were already ported.

| id | Express 5 | Port | Why |
|---|---|---|---|
| headers.01 | finalhandler's `Cannot METHOD /path` page (a method no route has, e.g. DELETE /api/articles) carries `Content-Security-Policy: default-src 'none'` and `X-Content-Type-Options: nosniff` | `app.notFound`: `c.html(page, 404, FinalhandlerHeaders)` for methods other than GET | The hosted re-judge of #502 (run 50185308964) showed both missing on the four 405-style probes. |
| headers.02 | `res.json`: `application/json; charset=utf-8` on every JSON answer | the first middleware (the one that already copies `cors()`) sets `application/json; charset=utf-8` after `next()` when the answer says `application/json`: Hono 4's `c.json` sends no charset, and `onError` answers pass through the same middleware | `content-type` parameters differed on 393 answers of the re-judge. |

Calibrated: Express 5.2 (the original's package.json), finalhandler 2.x.
