---
when: phase=port|fix, mode=api, area=errors|headers
level: must
check: G16
evidence: examples/api-express-to-nestjs/port/src/common/all-exceptions.filter.ts
---
# Response headers: Express's defaults in the port

The general rule is `stacks/express` `keep.06`; this is how the port applies it. The original's own headers
(`cors()`: `Access-Control-Allow-Origin: *`) were already ported.

| id | Express 5 | Port | Why |
|---|---|---|---|
| headers.01 | finalhandler's `Cannot METHOD /path` page (a method no route has, e.g. DELETE /api/articles) carries `Content-Security-Policy: default-src 'none'` and `X-Content-Type-Options: nosniff` | `AllExceptionsFilter`, Nest's "no route" branch for methods other than GET: `res.set({...})` before the HTML page | The hosted re-judge of #502 (run 50185308964) showed both missing on the four 405-style probes. |

Calibrated: Express 5.2 (the original's package.json), finalhandler 2.x.
