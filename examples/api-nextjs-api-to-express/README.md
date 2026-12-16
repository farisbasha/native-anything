# Example: Next.js app to Express (API mode)

The backend of a real Next.js 14 app, extracted into a standalone Express service in TypeScript, and checked
with `rwa prove api` against the original running next to it.

| | |
|---|---|
| Original | [likui628/next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit `896dad6` (Next.js 14.0.3 App Router, NextAuth 4.24 credentials + JWT sessions, Prisma 5, PostgreSQL) |
| Port | [`port/`](port): Express 4, Prisma schema copied unchanged, 12 route handlers plus the NextAuth routes, NextAuth-compatible sessions |
| Run | 16 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `rwa` 0.4.0-alpha.2, `scripts/api-proof/run.sh` |
| Result | **171 of 171 items pass, 0 findings, noise floor 0 of 154 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)) |
| Corpus | 48 hand-written requests (register, NextAuth login with CSRF and cookie, articles, favorites, follows, comments, sign out, and the failure path of each) plus 106 generated edge probes; 7 logical database tables; access matrix for the GET, PUT and DELETE endpoints (anonymous, a member, as written) |
| Can the run fail? | 10 of 12 planted defects caught (baseline with no defect: 0 findings); missed: slug-suffix (not expected); session-cookie-not-httponly (expected: cookie flags are not compared) ([table](results/mutants.json), script [`rig/mutants.py`](rig/mutants.py)) |

## What the first run found

The first run of a straight port was at 161 of 178. Everything left was in the NextAuth edge cases, nothing in
the article, comment, favorite, follow or database behaviour. The fixes, each from a finding with a fix hint:

- Credentials failure answers **401** with `{url: ".../api/auth/error?..."}` in JSON mode, not the 200 and
  `/login?error=` the configured sign-in page suggests.
- `GET /api/auth/session` has **no `name`** key (not `null`): the credentials `authorize()` returns the Prisma
  user, which has no `name`.
- `Content-Type: text/plain` on redirects (Express `res.redirect` adds a body), 405 instead of 404 for a
  method the route file does not export (and for `OPTIONS`), the csrf and callback-url cookies set on every
  auth request that arrives without them.
- A Next.js page route (`/rwa-unknown-route` answers 200) is not part of the API: one waiver, with a reason.

## Behaviour of the original that the port keeps

`PUT /api/user` has no authentication (anyone can change anyone's account by id); `DELETE .../favorite` when logged
out is an empty 500; an article update demands a `slug` field in the body. The access matrix shows the open door on
both sides. They are listed with the requests that show them in
[`packs/nextjs-api-to-express/mappings/old-behaviour-kept.md`](../../packs/nextjs-api-to-express/mappings/old-behaviour-kept.md).
The port keeps them so it works the same; fix them afterwards as a switchable change.

The unexpected miss: a changed slug scheme for repeated titles (`a-1-2` becomes `a-2`). The slug of the third copy is
not captured by a later request, slugs are masked by the normaliser as server-made values, and the database key is
author plus title, so nothing compares it. A corpus that reads the slug back (a `GET` by that slug) would catch it.

## What is not covered

- The read side that server components did. The new `GET /api/data/*` endpoints have no counterpart on the old
  side. They share the Prisma functions with the write handlers (the favorite handlers answer through
  `getArticle`, which is compared), but their list, filter and pagination code is not compared over HTTP.
- `revalidatePath` (no frontend attached; `lib/revalidate.ts` is a webhook that is not exercised), server actions that
  mutate, file uploads, edge runtime handlers, streaming. None of them is in this app's API.
- Session cookie attributes (`HttpOnly`, `SameSite`): `rwa prove api` compares status, content type, `location`
  and `allow`, not cookie flags. A seeded defect that drops `HttpOnly` is not caught.
- The database diff compares the end state after each run (a row created and deleted in the same run is invisible).
- One app. The status of the pack comes from the proof ledger (`rwa ledger show nextjs-api-to-express`), not from this page.

## Run it yourself (Linux, Docker, Node 22)

The hosted proof does this in CI (`gh workflow run api-proof.yml -f pair=nextjs-api-to-express`). On your own box:

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-express out
```

It clones the original at the pinned commit (`pins.env`), builds both images (`rig/Dockerfile.old`, `rig/Dockerfile.new`),
starts them next to one PostgreSQL 17 (a database per side), runs `rwa prove api` and writes the report to `out/`.
`rig/dev.sh` is the fast loop while working on the port (bind mounts, no image build); `python3 rig/mutants.py > results/mutants.json`
plants defects one by one (about 40 minutes, uses `dev.sh`). Containers are named `rwan-*`; stop one rig before starting the other.

## Layout

| Path | What |
|---|---|
| `port/src/routes/` | one file per route folder of the original (`users`, `articles`, `comments`, `profiles`, `auth`) plus `data` (new read endpoints) |
| `port/src/lib/` | what the handlers share: `session.ts` (NextAuth v4 JWE and CSRF), `response.ts`, `queries.ts` (the data functions of `src/actions`), `validation.ts` (zod schemas, verbatim) |
| `port/test/session.test.ts` | unit test of the session code (`npm test` inside `port/`, no database) |
| `nextjs-vs-express.api.json` | the replay corpus, database mapping, access matrix, noise runs, the one waiver |
| `rig/` | `rig.sh` (the proof contract), the two Dockerfiles, `dev.sh` (fast loop), `sqlq.sh` (SQL to JSON), `seed.sql`, `mutants.py` |
| `results/` | committed report, findings, board, seeded-defect table |

The method for an agent is the pack [`nextjs-api-to-express`](../../packs/nextjs-api-to-express). The Hono version
of the same extraction is [`api-nextjs-api-to-hono`](../api-nextjs-api-to-hono).
