---
type: fix
---
laravel-to-axum: the port adds the headers Laravel adds (HandleCors `Vary: Origin` with credentials, Symfony's `Cache-Control: no-cache, private`), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
