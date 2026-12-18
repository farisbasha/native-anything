---
type: fix
---
rails-to-axum and rails-to-express: a JSON request to a path outside `/api` that no route takes gets the empty 404 of the original's catch-all route (`home#error_404`), not the PublicExceptions page; rule `headers.07`.
