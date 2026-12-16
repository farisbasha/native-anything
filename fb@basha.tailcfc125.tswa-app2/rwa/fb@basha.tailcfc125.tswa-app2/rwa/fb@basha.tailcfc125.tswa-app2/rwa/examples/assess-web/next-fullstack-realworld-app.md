# Portability card: next-fullstack-realworld-app

Next.js 14.0.3, React 18.

**9** pages · **14** API operations · **1** server action

## Packages to replace

| Package | Effort | Equivalent | Note |
| --- | --- | --- | --- |
| `next` | medium | expo-router | Web-only package: replace it, do not copy it. |
| `tailwindcss` | medium | nativewind | Web-only package: replace it, do not copy it. |

## Routes

Found by static analysis of nextjs 14.0.3 (app). Full list with file:line: `rwa routes . --json`.

| Kind | Route | Detail | Where |
| --- | --- | --- | --- |
| page | `/[locale]` | server | `src/app/(browse)/[locale]/(home)/page.tsx:14` |
| page | `/[locale]/[...not_found]` | server | `src/app/(browse)/[locale]/[...not_found]/page.tsx:4` |
| page | `/[locale]/article/[slug]` | server | `src/app/(browse)/[locale]/article/[slug]/page.tsx:60` |
| page | `/[locale]/editor` | server | `src/app/(browse)/[locale]/editor/page.tsx:20` |
| page | `/[locale]/editor/[slug]` | server | `src/app/(browse)/[locale]/editor/[slug]/page.tsx:33` |
| page | `/[locale]/login` | server | `src/app/(browse)/[locale]/login/page.tsx:32` |
| page | `/[locale]/profile/[username]` | server | `src/app/(browse)/[locale]/profile/[username]/page.tsx:122` |
| page | `/[locale]/register` | server | `src/app/(browse)/[locale]/register/page.tsx:32` |
| page | `/[locale]/settings` | server | `src/app/(browse)/[locale]/settings/page.tsx:32` |
| api | `/api/articles` | POST | `src/app/api/articles/route.ts:8` |
| api | `/api/articles/[slug]` | PUT, DELETE | `src/app/api/articles/[slug]/route.ts:46` |
| api | `/api/articles/[slug]/comments` | GET, POST | `src/app/api/articles/[slug]/comments/route.ts:13` |
| api | `/api/articles/[slug]/comments/[commentId]` | DELETE | `src/app/api/articles/[slug]/comments/[commentId]/route.ts:11` |
| api | `/api/articles/[slug]/favorite` | POST, DELETE | `src/app/api/articles/[slug]/favorite/route.ts:18` |
| api | `/api/auth/[...nextauth]` | GET, POST | `src/app/api/auth/[...nextauth]/route.ts:5` |
| api | `/api/profiles/[username]/follow` | POST, DELETE | `src/app/api/profiles/[username]/follow/route.ts:17` |
| api | `/api/user` | PUT | `src/app/api/user/route.ts:7` |
| api | `/api/users` | POST | `src/app/api/users/route.ts:8` |

## Backend vs front end

**Backend**

- 14 API operations in 9 route handlers
- 1 server action
- 1 middleware
- data: prisma, sql-client
- auth: next-auth, password-hash

**Front end**

- 9 pages (9 server-rendered, 0 client)

## Rewrite paths

No path below is proven on a real app yet: "proven" needs a committed, CI-reproduced parity report.

| Path | Side | Pack | Check with | Note |
| --- | --- | --- | --- | --- |
| Next.js route handlers to an API server (Express, Hono or NestJS) | backend | none yet | rwa parity api (replay one corpus on both backends; rwa routes --requests makes a starter corpus) | No pack and no recorded proof; the API parity loop itself works on any HTTP backend. |
| Next.js front end to Expo (React Native) | frontend | none yet | rwa web capture / rwa web compare (web at phone size vs the Expo screens) | No nextjs-to-expo pack yet. react-web-to-expo covers the client-side UI only (no server components, no routing conventions). |

## Rough effort

| Target | Size | Hours (rough) | Pack | Basis |
| --- | --- | --- | --- | --- |
| API server: Express (or Hono / NestJS) | M | 35-75 | none yet | 14 route handler verbs x 1.5 h: 21 h; 1 server actions x 2 h: 2 h; 1 middleware x 3 h: 3 h; auth: 10 h; data layer (prisma, sql-client): 4 h; cache invalidation: 3 h; API shell (server, config, build): 8 h; Hono and NestJS cost about the same; only Express has a pack |
| React Native / Expo (front end) | M | 50-105 | none yet | 9 routes x 4 h: 36 h; 9 server-rendered pages x 1.5 h (data loading moves to API calls): 13.5 h; 2 web-only packages x 3 h: 6 h; app shell: 16 h; logic and state carry over; UI is rebuilt |

Rough hands-on hours for one developer (reading, porting, checking), not agent compute time and not a quote. The range is -30% / +50% around the model value. Screens are scored by the inventory (1-5), modules by their effort.

Web estimates: each route handler verb 1.5 h, server action 2 h, middleware 3 h, auth 10 h, data layer 4-8 h, uploads 4 h, cache invalidation 3 h, API shell 8 h; Expo side 4 h per page (+1.5 h when the page renders on the server), 3 h per web-only package, 8 h per heavy package (maps, editors, 3D, PDF, media), 16 h app shell. Static analysis only: these are counts times constants, not measurements.

## Packs for this source

- [react-web-to-expo](https://github.com/farisbasha/rewrite-anything/tree/main/packs/react-web-to-expo): React Web to Expo, experimental (not in the npm package; see the repository)

## Next

- rwa routes . --json   (every page, API verb, server action with file:line)
- rwa routes . --requests   (starter corpus for rwa parity api; fill in auth and path variables)
- Check PACKS.md for the pack of your pair, or request one

_Estimates are rough. Nothing was built or run. Generated by `rwa assess`._
