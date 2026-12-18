---
type: fix
---
`nextjs-api-to-express`, `nextjs-api-to-fastify`, `nextjs-api-to-hono`: the example ports send JSON as `application/json` without a charset, send no `Cache-Control` on the NextAuth answers, and read a NextAuth POST body only when its content type is JSON or a form, as next-auth 4.24 does (rules `routing.05`, `auth.14`, `auth.15`).
