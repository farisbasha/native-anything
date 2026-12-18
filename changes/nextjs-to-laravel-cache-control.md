---
type: fix
---
`nextjs-to-laravel`: the example port sends `Cache-Control` as the Next.js original does: none on route handlers and middleware answers, Next.js's values on server action answers and their redirects (rule `http.08`).
