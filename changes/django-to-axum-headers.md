---
type: fix
---
django-to-axum: the port adds the headers Django's middleware adds (security headers, `Vary: origin`, `Vary: Cookie` on the article list), so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.
