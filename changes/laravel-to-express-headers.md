---
type: fix
---
laravel-to-express: the port adds the headers Laravel adds (HandleCors `Vary: Origin`, `Cache-Control: no-cache, private`) and sends JSON as `application/json` without a charset, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.
