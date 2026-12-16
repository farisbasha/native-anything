# Framework discovery: `rwa routes` and `rwa assess` for web apps

`rwa assess` and `rwa routes` read a Next.js or React web project and list what is in it: pages, API routes
(per HTTP verb), server actions, middleware, data layer, auth, caching, environment variables and uploads.
Everything is **static analysis**: files are read, nothing is installed, built or run, and no project code
is executed. Every item carries `file:line` evidence, and the output is deterministic (sorted, relative
paths, no timestamps), so it is safe to diff and to commit.

```
rwa assess [dir] [--json|--md] [--svg card.svg]   portability card (adds routes, backend/front end split, rewrite paths)
rwa routes [dir]                                  the discovery as text
rwa routes [dir] --json                           the full discovery (schema rewrite-anything/routes@0)
rwa routes [dir] --openapi                        OpenAPI 3.0 skeleton of the API routes
rwa routes [dir] --requests                       a { "kind": "requests" } corpus entry for API mode
rwa routes [dir] --framework nextjs|react-web     skip auto-detection
```

## What is detected

| | Next.js (`nextjs`) | React web (`react-web`: Vite, CRA, other) |
| --- | --- | --- |
| Pages | App Router `app/**/page`, route groups `(x)`, dynamic `[x]`, `[...x]`, `[[...x]]`, `[locale]` i18n, layouts per page, `loading`/`error`, `not-found`; Pages Router `pages/**` with SSR/SSG (`getServerSideProps`, `getStaticProps`) | react-router `createBrowserRouter`/`createHashRouter`/`useRoutes` object routes (nested `children`, `index`, `lazy`, `Component`, `element`, loaders and actions), JSX `<Route>` trees (react-router and wouter), TanStack Router file routes (`createFileRoute('/x')`) |
| API | App Router `route.ts` verbs (`export function GET`, `export const POST = ...`, `export { handler as GET }`, `export const { GET, POST } = handlers`); Pages Router `pages/api/**` verbs from `req.method` checks, `switch`, `includes()`, next-connect chains | none (a front end calls an API: `clientApiCalls` lists the literal URLs it fetches) |
| Server side | `"use server"` actions (file level and inline), `middleware.ts` / `proxy.ts` with `matcher`, `runtime = 'edge'`, server vs client components (`"use client"`) | n/a |
| Cross-cutting | Prisma (schema models, provider), Drizzle (tables), Supabase (tables), Mongoose, TypeORM, GraphQL, tRPC, Redis, SQL clients; next-auth / Auth.js, Clerk, Supabase auth, Lucia, Auth0, Firebase auth, JWT; `revalidatePath`/`revalidateTag`/`unstable_cache`, fetch cache options, segment config; `process.env.X` and `.env.example`; multipart / `formData()` / formidable / multer uploads; heavy web packages (maps, editors, charts, 3D, PDF, media) | data layer clients, auth, env (`import.meta.env`, `REACT_APP_`), uploads, heavy web packages, literal `fetch`/`axios` URLs |

`rwa assess` turns that into:

- counts: pages, API routes and operations (route x verb), server actions, server-rendered vs client pages,
  components with and without `"use client"`;
- the route list (also in `--json` as `web.routes`);
- a backend vs front end split, effort estimates per side in the same style as the rest of the card;
- **rewrite paths** with the pack that covers each (or "no pack yet") and the command that checks the result
  (`rwa parity api` for the backend, `rwa web capture` / `rwa web compare` for the front end).

**Honesty about packs.** `react-web-to-expo` exists (experimental, one sample app). `nextjs-api-to-express` and
`nextjs-to-expo` are listed as packs only when they exist in this repository's pack index; until then the card says
"no pack yet". `proven` is `false` for every web path: it turns true only with a committed, CI-reproduced parity report.
The effort numbers are counts times constants (see the note printed with them), not measurements.

## Limits (read before trusting a count)

- A route is found by file layout or by reading a literal route table. Routes built in a loop, spread from another
  module (`...moreRoutes`), generated at run time, or defined by a plugin are not seen. When a router array cannot be
  read the output says so in `warnings`.
- Verbs of a `pages/api` handler come from `req.method` comparisons. A handler that never looks at the method is
  reported as `ANY` with `methodsDetected: false` (an OpenAPI skeleton emits one operation for it: POST for GraphQL/tRPC, else GET).
  A handler that checks only `OPTIONS` is treated the same way (that is a CORS preflight).
- Server vs client component is the **file directive** (`"use client"` at the top), not the import graph: in the App Router
  an unmarked file imported by a client component runs on the client too. The count says "without directive" for that reason.
- `authHint` means the handler reads a session, token or `Authorization` header. It is a hint, not proof the route is protected.
- Parallel route slots (`@slot`) and intercepting routes (`(.)x`) are not listed as pages (they are not URLs); a warning counts them.
- A React app without a router (views switched by state) lists the files under `src/pages|screens|views|routes` as screens,
  marked `heuristic` with an unknown route (`?Name`).
- TypeScript path aliases other than `@/` and `~/` are not resolved, so `componentFile` may be empty.
- Files over 400 KB, and anything under `node_modules`, `.next`, `dist`, `build`, test and story files, are skipped.

## Use the discovery as an API corpus (importer)

`rwa routes --requests` prints a corpus source you can paste into `rewrite-anything.api.json`
(see [api-mode.md](api-mode.md)):

```
rwa routes . --requests            # { "kind": "requests", "requests": [ { "id": "get-api-articles", ... } ] }
rwa routes . --openapi > openapi.json   # then { "kind": "openapi", "path": "openapi.json" }
```

- Path parameters become `{{name}}` variables. Define them under `chain.vars` (the command prints the list on stderr)
  or capture them from an earlier request.
- Multipart upload routes and auth-library handlers (`/api/auth/[...nextauth]`) are skipped and reported on stderr:
  a `requests` entry carries JSON bodies only, and a login flow needs to be written by hand.
- Bodies are empty (`{}`): static analysis does not know the schema. Fill in realistic bodies, or import a Bruno/Postman
  collection instead and use this list to check nothing is missing.
- The same code is the template for other importers: `src/core/frameworks/export.ts` (`discoveryToRequests`,
  `discoveryToOpenApi`) takes a `Discovery` and returns plain data. Copy one to add Bruno, Postman or k6 output.

## How to add a framework adapter

An adapter is one file implementing `FrameworkAdapter` (`src/core/frameworks/types.ts`, interface version
`FRAMEWORK_ADAPTER_API = 1`). It does not touch `assess` or the CLI.

Checklist:

1. Copy `templates/framework-adapter/adapter.ts.tpl` to `src/core/frameworks/<id>.ts` (id: lowercase, e.g. `remix`, `nuxt`).
2. `detect(dir)`: manifest files only (`package.json` dependency, config file). Return the version and evidence, or `undefined`.
3. `discover(dir)`: build a `Discovery` from `emptyDiscovery(...)`; use `listFiles`, `loadSources` (`Src.text` has comments
   blanked and the same offsets, `Src.lineAt(offset)` gives the line), `matchBracket`/`splitTop` for literal tables, and the
   shared scanners in `common.ts` (env, uploads, auth, data layer, caching, heavy packages). End with `return finish(d)`.
4. Every page, API route, server action and capability needs `file:line` evidence that points at a real line.
   Never execute, import or `require` project code. Only read files.
5. Register it in `ADAPTERS` in `src/core/frameworks/index.ts` (more specific adapters first).
6. Add a small fixture under `test/fixtures/frameworks/<name>/` that exercises every construct you claim (and one tricky case:
   comments, a lone apostrophe in JSX, a dynamic route you cannot read), then add a line to `FIXTURES` in `test/frameworks.test.ts`.
   The conformance tests then check for you: determinism, relative paths only, every evidence line exists, counts match lists.
7. Add one test for each construct (copy the style of the Next.js ones) and run it in one command:

   ```
   npm run build && node --test dist/test/frameworks.test.js
   ```
8. If `rwa assess` should recommend rewrite paths for it, add a branch in `src/core/assess/web.ts` (counts, effort basis,
   `paths` with the pack ids that are expected). Say "no pack yet" until the pack exists.
9. Document what is and is not detected in this page (the table and the limits), and add a line to the `CHANGELOG.md`.

Keep adapters small and boring: regular expressions and bracket matching beat a half-working parser, and "not detected,
here is a warning" beats a wrong count.
