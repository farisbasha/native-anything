# Pre-registration: cra-to-vite

Written 18 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports)
to choose the states and to check that each one is reached; nothing was ported.

Why this pair: the React team deprecated Create React App in February 2025 (https://react.dev/blog/2025/02/14/sunsetting-create-react-app),
and many applications still build with `react-scripts`, often through CRACO or react-app-rewired. The move to Vite looks like
configuration only, but each piece of it changes behaviour without a build error when it is done wrong: `REACT_APP_*` variables
become `undefined`, `%PUBLIC_URL%` stays in the HTML as text, CSS Modules lose their camelCase names, Sass `~` imports, CRACO
aliases, the TypeScript check that `react-scripts build` ran, Jest's globals.

## Application

- Repository: https://github.com/johndatserakis/koa-react-notes-web
- Commit: 16036b6f5d8cf270c8ed72cd00377f7ed169ced9 (5 September 2020, the last commit)
- Licence: MIT, `LICENSE` at that commit (copyright 2018 John Datserakis)
- What it is and who uses it: Koa-React-Notes, a notes application (sign-up, sign-in with access and refresh tokens, a paged
  list of notes, create, edit and delete, forgotten and reset password), the React half of a published trio with a Vue client
  and a Koa API (66, 197 and 356 stars; it had a public deployment). Create React App 3.4.1 driven by CRACO 5.6, TypeScript 3.8,
  React 16.13, Redux, React Router 5, Formik and Yup, react-bootstrap with Bootstrap 4 Sass, node-sass 4.14.1, CSS Modules, two
  Jest test files. Upstream never moved it to Vite, so no answer to this exercise exists in its history.
- Size: 50 TypeScript files, about 3,000 lines, plus about 1,500 lines of SCSS; 10 routes, 30 states compared.
- Candidates you looked at and why you did not use them:
  - gothinkster/react-redux-realworld-example-app (MIT, the catalogue's sample): react-scripts 1.1, no environment variables, no
    Sass, no CSS Modules, no alias; it would exercise almost none of what changes.
  - HospitalRun/hospitalrun-frontend (MIT, archived): no lockfile at its pin, and its data is PouchDB syncing live with CouchDB in
    IndexedDB; one `REACT_APP_*` variable, no Sass imports.
  - algorithm-visualizer/algorithm-visualizer (MIT): Sass modules, a proxy and `baseUrl` imports, but no environment variable, no
    tests, and a GitHub logo in its header on every screen.
  - algorithms-in-action/algorithms-in-action.github.io (MIT): react-scripts 5, SVG components, CSS Modules and 44 tests, no
    environment variable and no API; its about page shows photographs of real people. A good second application (SVG components).
  - FightPandemics (MIT): sponsor logos and a Google Maps key; staking-launchpad (CC0): wallet libraries and client logos;
    cypress-realworld-app (MIT): the Cypress logo on its pages. None was built.

| Create React App feature | Where in the original |
|---|---|
| `REACT_APP_API_URL` (the API base of every request) and `REACT_APP_URL` (sent in the forgot-password request) | `src/common/axios.ts`, `src/components/user/forms/ForgotForm.tsx`, `.env.development`, `.env.production` |
| `REACT_APP_GA_TRACKING_ID` and `process.env.NODE_ENV` checks (`isDev`, `isProd`) | `src/App.tsx`, `src/common/get-env.ts`, `src/common/ga-listener.tsx` |
| `public/index.html` with `%PUBLIC_URL%`; files in `public/` (fonts read by absolute `url("/fonts/...")`, icons, manifest) | `public/`, `src/assets/css/components/_fonts.scss` |
| CRACO: the `@` alias (webpack and Jest), CSS Modules `localsConvention: "camelCase"`, the stylelint webpack plugin | `craco.config.js`, `tsconfig.paths.json` |
| Sass through node-sass: `~sanitize.css`, `~bootstrap/scss/bootstrap`, `~@/...` imports; CSS Modules with `:global` | `src/assets/css/app.scss`, `*.module.scss` |
| Images imported from `src/assets` (hashed URLs) | `Nav.tsx`, `NotFound.tsx`, `Maintenance.tsx` |
| Jest through `craco test` with `@testing-library/jest-dom` | `src/__tests__/`, `src/setupTests.ts` |
| **Not exercised** | SVG as `ReactComponent`, a registered service worker (react-scripts 3 writes `service-worker.js` and a precache manifest, nothing registers them), `proxy` / `setupProxy.js` (production calls `/api/v1` on its own origin through a host redirect), `baseUrl` imports |

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), folder [examples/koa-react-notes](../examples/koa-react-notes/).
- The original is built with its own toolchain: its lockfile, react-scripts 3.4.1 under CRACO, node-sass 4.14.1 under node 14.21.3.
  Node 14 and the node-sass binding are fetched from their release pages and checked by sha256; install scripts are off
  ([build-original.sh](../examples/koa-react-notes/build-original.sh)).
- **No file of the checkout changes.** The API address is `REACT_APP_API_URL` in the build environment, which wins over
  `.env.production` (where it is empty). **One change to the built files, the same on both sides**: the badge images of the home
  page (shields.io, live counts and third-party logos) are pointed at a closed local port, so both sides show their alt texts
  ([offline/](../examples/koa-react-notes/offline/README.md)).
- API: [mock-api/server.mjs](../examples/koa-react-notes/mock-api/server.mjs), an offline stand-in for koa-vue-notes-api (MIT,
  the API the application was written for, read at `5bfcbfb7`) with its routes, response shapes, error bodies and CORS, and **our
  own data** (one invented user, 25 invented notes, a second user's note). The store returns to its fixture at every sign-in, so
  every state that signs in starts from the same notes.
- Clock: frozen at 2 March 2026 09:00 UTC (`now` in the flow). The access token is never checked for expiry by the client.
- Headless Chrome, phone 384 x 762 (`galaxy-a22-5g`) and desktop 1280 x 900, light, `pageChecks.console` on. No photograph and no
  third-party logo in any state (the account picture is a grey silhouette; the badges do not load).

## What will be compared

[examples/koa-react-notes/flow.json](../examples/koa-react-notes/flow.json), 30 states, 60 results. Every state starts from a
fresh browser profile (empty `localStorage`).

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| home | home | page load | signed-out nav, the home text, the badges' alt texts, the footer; global Sass, fonts from `public/` |
| not-found | not-found | deep link `/no-such-page` | catch-all route, an image imported from `src/assets`, CSS Modules classes |
| maintenance | maintenance | deep link `/maintenance` | no nav or footer (the app reads `window.location.pathname`), image, CSS Modules |
| login | login | deep link `/user/login` | the form |
| login-required | login-required | submit empty | Yup messages |
| login-short-password | login-short-password | a 5-character password | Yup min-length message |
| login-wrong-password | login-wrong-password | wrong password | the API's 400 through `REACT_APP_API_URL`; the error toast |
| login-ok | login-ok | sign in | POST /user/authenticate, token decoded, GET /notes (limit 1000), the dashboard with 25 notes |
| dashboard-signed-out | dashboard-signed-out | deep link `/dashboard`, signed out | the route's redirect to home |
| dashboard-reload | dashboard-reload | sign in, full load of `/dashboard` | user from the stored token, GET /notes page 0 of 20, "Load more..." |
| dashboard-load-more | dashboard-load-more | as above, then "Load more..." | page 1, 25 notes, the button gone |
| home-signed-in | home-signed-in | sign in, full load of `/` | signed-in nav with the account picture, the user as JSON |
| user-menu | user-menu | sign in, open the account menu | "Signed in as" and the e-mail (phone: the collapsed nav opened first) |
| logout | logout | sign in, menu, Logout | tokens and notes cleared, signed-out home |
| create-note | create-note | sign in, "Create Note" | the empty note form |
| create-note-required | create-note-required | submit it empty | Yup messages |
| create-note-ok | create-note-ok | fill and submit | POST /notes, the new note on top of the list |
| edit-note | edit-note | sign in, click the first note | GET /notes/25, the filled form |
| edit-note-save | edit-note-save | change the title, Update | PUT /notes/25, the list shows the new title |
| edit-note-delete | edit-note-delete | Delete, confirm accepted | DELETE /notes/25, the list without it |
| edit-note-missing | edit-note-missing | sign in, deep link `/edit-note/999` | the API's empty note, "No note found...", back to the dashboard |
| signup | signup | deep link `/user/signup` | six labelled fields |
| signup-invalid | signup-invalid | invalid e-mail, passwords differ | Yup messages |
| signup-duplicate | signup-duplicate | the taken username | the API's 400 DUPLICATE_USERNAME and the toast the application shows |
| signup-ok | signup-ok | a new account | POST /user/signup, home with the "Account created" toast |
| forgot | forgot | deep link `/user/forgot` | the form |
| forgot-sent | forgot-sent | submit an e-mail | POST /user/forgot (its `url` built from `REACT_APP_URL`), home with the toast |
| reset | reset | deep link with token and e-mail in the query | the reset form |
| reset-mismatch | reset-mismatch | passwords differ | Yup message |
| reset-ok | reset-ok | submit | POST /user/reset, home with the "Password Reset" toast |

Noise measured while preparing this file (macOS, Chrome 159, frozen clock): the original against its second capture differs by
**0 px in all 60 results** and passes structure in all 60; no state logs a console error. Every capture was opened: each state
shows what the table says (the signed-in states show the dashboard, the menu or the forms, not the sign-in page).

## Pass criteria

- Every state at both viewports (60 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor (0 px if it stays clean) and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not
  captured fails.
- The port: Vite (the current major) with `@vitejs/plugin-react`, the `sass` package in place of node-sass, no `react-scripts`,
  `@craco/craco` or `react-app-rewired`; the application's components, styles, assets and libraries as they are (React stays 16.13:
  a build migration, not an upgrade). `tsc --noEmit` runs before `vite build` in the port's build. The two Jest test files run under
  Vitest; their result is logged, it is not part of the web proof.
- At least twelve planted defects, written now (below), each caught or missed with a reason, plus an unchanged control copy that
  must pass. A defect whose port does not build is recorded as "caught (build)": the hosted judge builds the port, so such a port
  fails every state; the table counts these apart from the ones the checks catch on screen.
- The proof that counts is the hosted run on `main`. The application passes with 60 of 60; otherwise it is recorded as failed.

Planted defects, fixed before the port (each goes into a fresh copy of the finished port, one at a time):

| Id | Defect | State expected to show it |
|---|---|---|
| api-env-not-in-build | the code reads `import.meta.env.VITE_API_URL`, but the build still sets only `REACT_APP_API_URL` (rule `env.02`) | every state that calls the API (login-ok and after, signup, forgot, reset) |
| api-env-old-prefix | the code reads `import.meta.env.REACT_APP_API_URL` with no `envPrefix` | the same |
| process-env-shim | `define: { "process.env": {} }` and `process.env.REACT_APP_API_URL` left in the code | the same |
| reset-url-old-prefix | the forgot form reads `import.meta.env.REACT_APP_URL` | none on screen: the address only goes into the request body |
| public-url-left | `%PUBLIC_URL%` left in `index.html` | none on screen: favicon and manifest links are not drawn |
| relative-base | `base: "./"` in `vite.config` | every state that starts on a nested address |
| camelcase-locals-missing | no `css.modules.localsConvention` | home (the Signup button), not-found (the image) |
| viewport-meta-dropped | the new `index.html` without the viewport `<meta>` | every phone state |
| tilde-imports-dropped | the three `~sanitize.css` imports removed from `app.scss` instead of resolved | every state |
| global-css-after-modules | the global `app.scss` imported after the components' CSS Modules | the signed-out nav (Signup button) |
| public-fonts-missing | `public/fonts` not carried over | every state |
| alias-missing | the `@` alias left out of `vite.config` | caught (build) |
| type-error | a type error in a used file (`tsc --noEmit` stops the build) | caught (build) |
| template-title | the `<title>` of the Vite template left in `index.html` | none on screen |
| strict-mode-added | the Vite template's `<React.StrictMode>` around the application | none on screen (React 16 production build) |

Rules for the port: written from this pack's files, the application's source, the upstream pages linked in `mappings/README.md`, and
the output of the original's build. No coordinate, size, colour or text value is taken from the original's captures or from a judge's
output: the CSS is the original's SCSS. The whole port is written before anything is compared; the numbers of the first complete
local run are kept as they are. Every place where the pack was wrong or silent is logged in `PORT-LOG.md`. No change to a
comparator, a tolerance, the flow, the mock or this state list after the port starts, except as a dated amendment below.

## Not compared

The dev server (hot reload; the original has no `proxy`), the tests (run under Vitest and logged separately), the service worker
files react-scripts 3 writes (nothing registers them), the favicon, manifest and document title, Google Analytics (off: no tracking
id), the forgot-password request body (`REACT_APP_URL`), the refresh-token path (only taken when the API rejects an access token),
the toasts' auto-close after 4 seconds, the pixels below the first screen of each state (the screenshot is one screen; the structure check reads the whole page), hover and focus styles,
Storybook, the lint and stylelint steps of the original's build script, the real koa-vue-notes-api, other browsers, dark mode.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
