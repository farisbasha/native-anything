---
type: fix
---
django-to-express: the port adds the headers Django's middleware adds (helmet with the four Django defaults, `Vary: origin`, `Vary: Cookie` on the article list), so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.
