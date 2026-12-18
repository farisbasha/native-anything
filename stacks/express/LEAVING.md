---
when: phase=plan|port|fix
evidence: packs/express-to-fastify/mappings/behaviour-to-keep.md
---
# Express: leaving (the original is Express)

Behaviour Express gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the body that a handler sees without a JSON content type
- level: must
- check: G16

Express leaves `req.body` undefined when the content type is not JSON. Reproduce what the handler then does.
Do: register only the parsers the original registers (`express.json()` and nothing for `text/plain`).
Don't: let the target parse `text/plain` into a string the handler never saw.
Why: the first express-to-fastify run had 6 findings from this alone.

## keep.02 Keep the error body of unexpected exceptions
- level: must
- check: G16

Read the error handler. If it puts `err.message` in the body, so must the port, for every 500.
Do: port the handler line by line.
Don't: return a generic 500 body.

## keep.03 Keep the 404 for unknown routes and the answer to OPTIONS
- level: should
- check: review

Express answers an unknown GET with the app's 404 handler and other methods with its HTML page; `cors()` answers any
`OPTIONS` with 204. Check both in the original's responses before porting.

## keep.04 Keep trailing slash and case handling
- level: should
- check: review

Express matches `/users/` and `/Users` to `/users` unless `strict routing` or `case sensitive routing` is set.

## keep.05 Keep query parsing
- level: should
- check: review

Express parses `?a[b]=1` with `qs` into `{a: {b: "1"}}` (`query parser: extended`). Repeated keys become arrays.

## keep.06 Keep finalhandler's protection headers and res.json's charset
- level: must
- check: G16

finalhandler's `Cannot METHOD /path` page (no route answered) carries `Content-Security-Policy: default-src 'none'`
and `X-Content-Type-Options: nosniff`. `res.json` always sends `application/json; charset=utf-8`.
Do: send both headers with the port's copy of that page; add the charset where the target omits it (Hono 4 `c.json`).
Don't: assume the target's not-found handler sends them; Fastify's, Hono's and Nest's do not.
Evidence: finalhandler `index.js` (`send`), express `lib/response.js` (`res.send`); packs/express-to-fastify
mappings/headers.md.
