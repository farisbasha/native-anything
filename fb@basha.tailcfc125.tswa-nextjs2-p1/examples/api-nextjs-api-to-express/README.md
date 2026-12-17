# Example: Next.js app to Express (API mode)

The backend of a real Next.js 14 app, extracted into a standalone Express service in TypeScript, and checked
with `rwa prove api` against the original running next to it.

| | |
|---|---|
| Original | [likui628/next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit `896dad6` (Next.js 14.0.3 App Router, NextAuth 4.24 credentials + JWT sessions, Prisma 5, PostgreSQL) |
| Port | [`port/`](port): Express 4, Prisma schema copied unchanged, 12 route handlers plus the NextAuth routes, NextAuth-compatible sessions |
| Run | 17 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `scripts/api-proof/run.sh` with default flags (probes on, 1 noise run), alternate ports through `RWA_RIG_PORT_OLD`/`RWA_RIG_PORT_NEW` |
| Result | **186 of 186 items pass, 0 findings (two findings under the one waiver for the Next.js page route and its locale cookie), noise floor 0 of 168 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)) |
| Corpus | 50 hand-written requests (register, NextAuth login with CSRF and cookie, articles, favorites, follows, comments, sign out, the failure path of each, and a comment written and read back on the literal slug of the third same-title article) plus 118 generated edge probes; 7 logical database tables; access matrix for 11 GET, PUT and DELETE endpoints (anonymous, a member, as written); `Set-Cookie` names and attribute sets compared (`normalise.cookies`) |
| Can the run fail? | **12 of 12 planted defects caught** (baseline with no defect: 0 findings), run with probes on and `--noise-runs 0` ([table](results/mutants.json), runner [`scripts/api-proof/mutants.mjs`](../../scripts/api-proof/mutants.mjs), defects [`rig/mutants.json`](rig/mutants.json)). Before the cookie and slug checks it was 10 of 12 |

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

## What the stricter checks found and fixed

The first seeded-defect run missed two defects: a changed slug scheme for repeated titles (`a-1-2` became `a-2`) and a
session cookie that lost `HttpOnly`. Slugs are masked as server-made values and the database key is author plus title,
so nothing compared them; cookie flags were not compared at all. Two changes closed both:

- The corpus writes a comment to, and reads comments from, the **literal** slug of the third article with the same title
  (`first-post-{{uid}}-1-2`, not a captured value). A different scheme answers 404 and an empty list there.
- `normalise.cookies: true` compares every `Set-Cookie` by name and attribute set (values and dates masked).

Switching the cookie check on showed real differences in all three ports that had been invisible. NextAuth sets the
callback-url cookie on every auth request that lacks it, sets the CSRF cookie on `GET /api/auth/session` too, renews the
session cookie on each valid session read, clears one it cannot decode, and clears the session cookie on sign out only
when one was sent. The ports now do the same (`ensureCallback` and the session branch in `routes/auth.ts`).

## What is not covered

- The read side that server components did. The new `GET /api/data/*` endpoints have no counterpart on the old
  side. They share the Prisma functions with the write handlers (the favorite handlers answer through
  `getArticle`, which is compared), but their list, filter and pagination code is not compared over HTTP.
- `revalidatePath` (no frontend attached; `lib/revalidate.ts` is a webhook that is not exercised), server actions that
  mutate, file uploads, edge runtime handlers, streaming. None of them is in this app's API.
- Cookie values (they are tokens and signatures) and exact expiry dates: only names, attribute sets, whether `Max-Age`
  and `Expires` are present, and whether a cookie is deleted are compared.
- The database diff compares the end state after each run (a row created and deleted in the same run is invisible).
- One app. The status of the pack comes from the proof ledger (`rwa ledger show nextjs-api-to-express`), not from this page.

zod 4 changed the default error wording (`Required` became `Invalid input: expected object, received undefined`, and so on); the ports pin the zod 3 text the original answers with (`src/lib/validation.ts`, pinned by `port/test/validation.test.ts`).


## Run it yourself (Linux, Docker, Node 22)

The hosted proof does this in CI (`gh workflow run api-proof.yml -f pair=nextjs-api-to-express`). On your own box:

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-express out
```

It clones the original at the pinned commit (`pins.env`), builds both images (`rig/Dockerfile.old`, `rig/Dockerfile.new`),
starts them next to one PostgreSQL 17 (a database per side), runs `rwa prove api` and writes the report to `out/`.
`rig/dev.sh` is the fast loop while working on the port (bind mounts, no image build). The seeded-defect check is
`node scripts/api-proof/mutants.mjs examples/api-nextjs-api-to-express` (about 25 minutes; `--only id,id`, `--rwa-args "--noise-runs 0"`).
Containers are named `rwan-*`; `RWA_RIG_PREFIX`, `RWA_RIG_PORT_OLD`, `RWA_RIG_PORT_NEW` change names and ports so two rigs can run side by side.

## Layout

| Path | What |
|---|---|
| `port/src/routes/` | one file per route folder of the original (`users`, `articles`, `comments`, `profiles`, `auth`) plus `data` (new read endpoints) |
| `port/src/lib/` | what the handlers share: `session.ts` (NextAuth v4 JWE and CSRF), `response.ts`, `queries.ts` (the data functions of `src/actions`), `validation.ts` (zod schemas, verbatim) |
| `port/test/session.test.ts` | unit test of the session code (`npm test` inside `port/`, no database) |
| `nextjs-vs-express.api.json` | the replay corpus, database mapping, access matrix, noise runs, the one waiver |
| `rig/` | `rig.sh` (the proof contract), the two Dockerfiles, `dev.sh` (fast loop), `sqlq.sh` (SQL to JSON), `seed.sql`, `mutants.json` (the planted defects) |
| `results/` | committed report, findings, board, seeded-defect table |

The method for an agent is the pack [`nextjs-api-to-express`](../../packs/nextjs-api-to-express). The Hono version
of the same extraction is [`api-nextjs-api-to-hono`](../api-nextjs-api-to-hono).
