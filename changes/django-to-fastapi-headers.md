---
type: fix
---
django-to-fastapi: the port adds the headers Django's middleware adds (security headers, `Vary: origin`, `Vary: Cookie` on the article list, also on the 500 page) and fills `Allow` on a 405 again, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.04`.
