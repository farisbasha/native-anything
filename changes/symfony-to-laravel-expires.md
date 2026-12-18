---
type: fix
---
symfony-to-laravel: the port sets `Expires` where Symfony's session listener does (session used, 405 page), so its proof passes the stricter header comparison; new rule `http.08`.
