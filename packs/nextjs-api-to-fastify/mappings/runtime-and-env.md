---
when: phase=scaffold|port|fix, mode=api
level: should
check: review
evidence: examples/api-nextjs-api-to-express/rig/rig.sh
---
# Runtime, environment, middleware, uploads

| id | Next.js | Fastify | Why | Evidence |
|---|---|---|---|---|
| runtime.01 | `.env`, `.env.local` loaded automatically | Pass the same variables to the process (Docker `-e`, `node --env-file`) | Next.js reads `.env*` for you; Fastify does not. Fail at start when a required variable is missing (`server.ts` does). | proven |
| runtime.02 | `NEXT_PUBLIC_*` variables | Frontend build setting only | They are inlined into client bundles at build time. The API never needs them. | proven (sample uses `NEXT_PUBLIC_API_URL` for the frontend only) |
| runtime.03 | `middleware.ts` with `matcher` | Fastify hooks (`onRequest`, `preHandler`), but only for what touches `/api` | The sample's matcher excludes `api`, so its three middlewares (locale routing, feed redirect, auth redirect) only affect pages. They move to the frontend, not to Fastify. Read the matcher before porting. | proven |
| runtime.04 | next-intl / locale segment `[locale]` | None in the API | Page-level concern. | proven |
| runtime.05 | `request.formData()` file uploads | `@fastify/multipart` with the same field names, same size limit, same storage target | Not in the sample. Compare the stored file bytes with a hash through a `command` DB or file check, since the response alone does not show them. | upstream docs only; API mode does not cover uploads yet |
| runtime.06 | `export const maxDuration`, route segment config | Server timeouts | Platform feature of the host (Vercel). | not in the sample |
| runtime.07 | Same public URL on both sides (`NEXTAUTH_URL`) | Set it equal in the rig | Redirect `Location` headers and callback URLs contain it. With different ports they differ for no real reason. | proven (rig uses `http://app.rwa.test` on both) |

## Frontend routes are not API routes

A path outside `/api` is served by the frontend. The sample answers an unknown path such as `/rwa-unknown-route`
with 200 and a page (a catch-all route). The Fastify service does not serve pages. The probe is waived in
`nextjs-vs-fastify.api.json` with that reason; no other waiver is used.
