---
type: fix
---
express-to-hono: the port sends finalhandler's protection headers with its 404 page and `charset=utf-8` on JSON as Express does, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
