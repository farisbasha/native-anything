---
type: fix
---
flask-to-axum: the port sends the CORS headers flask-cors sends (also without an `Origin`), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
