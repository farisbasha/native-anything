---
type: fix
---
rails-to-express: the port adds the headers of each layer of the original's Rack stack (Rails default headers, Rack::ETag, `Vary: Accept`, rack-cors `Vary: Origin`, Doorkeeper's `no-store`) and its session and `user_id` cookies, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.06`.
