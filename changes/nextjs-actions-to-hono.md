---
type: feature
---
New proof `nextjs-actions-to-hono` and pack `packs/nextjs-actions-to-hono`: TaxHacker (Next.js 16 server actions, better-auth cookie login, file uploads, Prisma 7) served by Hono. Every action becomes an explicit route; the proof replays one call as a server action on the original and as an HTTP route on the port, and compares responses, session cookie attributes, database rows and the bytes of uploaded files. Hosted: `gh workflow run api-proof.yml -f pair=nextjs-actions-to-hono`.
