# Example: Create React App to Vite (Koa-React-Notes)

A Vite port of [Koa-React-Notes](https://github.com/johndatserakis/koa-react-notes-web) (MIT, pinned at `16036b6f`), a notes
application on Create React App 3.4 with CRACO, TypeScript, Sass with CSS Modules, Redux and React Router 5, checked with `rwa web`
in the same browser. Pack: [packs/cra-to-vite](../..). The contract of this folder is
[docs/web-proofs.md](../../../../docs/web-proofs.md). Pre-registration: [../../proof/PREREG.md](../../proof/PREREG.md).

Local runs (macOS, Chrome 159, the original captured once for both; the ledger entry comes only from the hosted run on `main`):

| Run | Viewports | States passing structure, replica and console | Noise floor |
|---|---|---|---|
| first complete run (kept as it is) | phone 384 x 762, desktop 1280 x 900 | 32 of 60: every form label had another colour | 0 px |
| final run | phone 384 x 762, desktop 1280 x 900 | **60 of 60**, worst pixel difference 0 px | 0 px |

## What is compared

30 states of [flow.json](flow.json) on two viewports: the signed-out pages, every form empty, invalid and accepted, sign-in and
sign-out, the paged dashboard, create, edit and delete of a note, the error toasts the API's answers cause, deep links, the 404 and
maintenance pages. The API is [mock-api/server.mjs](mock-api/server.mjs), an offline stand-in for koa-vue-notes-api (MIT) with our
own data. The home page's shields.io badges are pointed at a closed local port on both sides ([offline/](offline/README.md)).

## How the port was made

[port/](port/) is the original's `src/`, `public/` (minus the font files no rule uses), `.env*` files and lockfile, with the build
moved to Vite: `index.html` at the root, `vite.config.mts` (the CRACO alias and CSS Modules convention, the Sass `~` prefix, the
classic JSX runtime of React 16.13), `import.meta.env.VITE_*` for the four `process.env` reads, `tsc --noEmit && vite build`, the two
Jest test files under Vitest (5 of 5 pass). Components and styles are the original's, except one space in a media query Dart Sass
rejects and the `colors()` Sass function, which reproduces what libsass compiled (rule `build.13`). The whole story, step by step,
is the [port log](../../proof/PORT-LOG.md).

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/cra-to-vite/examples/koa-react-notes/gate.sh /tmp/koa-react-notes-work
RWA=$PWD/dist/src/cli.js packs/cra-to-vite/examples/koa-react-notes/mutants.sh /tmp/koa-react-notes-work   # the planted defects
```

The original builds with node 14 and the node-sass binding for Linux x64 or macOS (x64, Rosetta on Apple silicon), both fetched
and checked by sha256 in [build-original.sh](build-original.sh).
