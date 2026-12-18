---
type: fix
---
flask-to-fastapi: the port sends the CORS headers flask-cors sends (also without an `Origin`, and on the 500 page), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
