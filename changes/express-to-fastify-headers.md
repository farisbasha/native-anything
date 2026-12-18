---
type: fix
---
express-to-fastify: the port sends finalhandler's `Content-Security-Policy` and `X-Content-Type-Options` with its 404 page, so its proof passes the stricter header comparison; new rule `headers.01` and `stacks/express` `keep.06`.
