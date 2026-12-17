# Port log: where the pack was wrong or silent

The `saas-starter` port, in the order things were found. Each entry names what went wrong, how it showed and the rule it became.
"Local" = the original (`next start`) and the port (`php -S`) on one Mac with one PostgreSQL, before the hosted runs.

| # | Found by | What happened | Rule |
|---|---|---|---|
| 1 | schema diff (`pg_dump --schema-only`, both databases) | Laravel's `timestamp()` is `timestamp(0)`; a `null` precision falls back to that default. Drizzle's `timestamp` has none. Every time would lose its milliseconds, and `createdAt` in the JSON would change. | `data.03` |
| 2 | local response diff | PHP sends `Content-Type: text/html` on a response that sets none (`default_mimetype`), and Symfony's `Response::prepare()` adds it too. The original's empty 500 and its redirects have no type. | `http.02` |
| 3 | local response diff | The middleware redirect of the original has the target URL as its body; a route-handler redirect has an empty body. Symfony's `RedirectResponse` writes an HTML page. | `http.03` |
| 4 | local response diff | Laravel's default `HandleCors` adds `Access-Control-Allow-Origin: *` on `/api`. The original has no CORS handling. | `http.04` |
| 5 | local response diff | Symfony re-serialises every `Set-Cookie` through its Cookie class and adds `Max-Age`; the original writes `Expires` only. The Set-Cookie comparison counts `Max-Age` as an attribute. | `auth.04` |
| 6 | local capture, blank home page, console `TypeError` | `JsonResponse(null)` sends `{}`, `Response.json(null)` sends `null`. The header's `if (!user)` saw a truthy `{}` and the page crashed. | `http.01` |
| 7 | local capture, activity page | The original computes "5 hours ago" on the server; an Inertia page renders in the browser, whose clock the proof freezes. The controller sends its own time and the component measures from that. | `render.03` |
| 8 | local capture, the original's own noise | A page streamed by Next.js reveals its Suspense content about 300 ms after the stream ends (`$RT` throttle); the capture settles about 150 ms after the load event. The original's activity page was captured as a skeleton in one run and as the list in the next. Every state of the flow waits 1000 ms. | `check.02` |
| 9 | local capture, activity page | The original reads `timestamp` columns as the Node process's local time; the port reads them as UTC. Same on a UTC host, different on this Mac (PostgreSQL and Node in IST). Both sides run with `TZ=UTC` and a UTC database. | `data.05` |
| 10 | install | `@tailwindcss/vite` 4.1.7 does not accept Vite 7. The original builds its CSS with `@tailwindcss/postcss` 4.1.7; the port uses the same plugin and the original's `postcss.config.mjs`, so the CSS comes from the same compiler. | `styles.01` |
| 11 | PHP 8.3 | `password_verify` reads the original's `$2b$` bcrypt hashes; `password_get_info` reports `unknown`, so Laravel's `Hash::check` (with its algorithm check) refuses them. New hashes keep the `$2b$` prefix. | `auth.03` |
| 12 | local capture, sign-up-error state | Laravel's global `ConvertEmptyStringsToNull` turned the form's empty hidden `inviteId` into `null`; Zod accepts `""` for an optional string and refuses `null`, so the port answered "Expected string, received null" instead of "Failed to create user". `TrimStrings` would change input the same way. Both are removed from the global stack. | `validation.02` |
| 13 | local capture, user-menu and signed-out states | The flow's `click` calls `element.click()`, which does not open a Radix menu (it opens on `pointerdown`). The flow opens it with a key press on the trigger (`press: Enter`), which main's driver already has. Not a port problem; written down for the next flow author. | `check.03` |
| 14 | local API proof, first run (34 of 47 items, noise 4 of 42) | A foreign `Origin` on an action: the port answered 400 (what one manual request showed while preparing); the original answers 500 with a Flight error row on every replay. | `auth.02` |
| 15 | local API proof, first run | A bad cookie on `/dashboard`: the original deletes it on a response it then discards, so its redirect has no `Set-Cookie`; the port deleted it. | `auth.06` |
| 16 | local API proof, the original's own noise | Four redirect-only actions differed between two runs of the original: the decoder read Next.js 15.6's page payload (`{b, f, S}`) as the action's value. A judge fix, not a port fix: pull request 358. After it: noise 0 of 42. | `check.07` |
| 17 | first hosted web proof (run 49997693966), judge job | The original's image did not build: `pnpm install --frozen-lockfile` failed. The original names no `packageManager`, so corepack took pnpm 12.29; its lockfile is v9 and installs with pnpm 10.28. The rig pins 10.28.1 and now shows the build log on a failure (the quiet build hid the reason). | `check.09` |
| 18 | first complete hosted API proof (run 50005989381): 42 of 47 items, noise 0 of 42 | The original's redirect URLs name the request's `Host` (normalised to `/sign-in`) in Docker; on this Mac, bound with `-H 127.0.0.1`, they named `localhost`, and the port copied that through `APP_URL`. Four requests differed. | `http.05` |
| 19 | same run | `checkoutAction` redirects to Stripe Checkout: for a target on another site the original answers 303 with `x-action-redirect`, an empty body and no content type. The local run could not show it (PHP reached the real Stripe). | `actions.03` |

First local comparison after the fixes above: home, sign-in, dashboard (signed in) and activity at desktop 1280, 0 px each.
