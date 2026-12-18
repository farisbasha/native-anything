# Port log: cra-to-vite

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done cra-to-vite` checks this file.

## What I read

- Before the port: every file under `src/` of johndatserakis/koa-react-notes-web at `16036b6f`, its `package.json`, lockfile,
  `craco.config.js`, `tsconfig*.json`, `.env*` files, `public/` and `netlify.toml`; the output of its build (`build/`, including the
  `service-worker.js` and precache manifest react-scripts 3 writes); the source of johndatserakis/koa-vue-notes-api at `5bfcbfb7`
  (routes, controllers, the JWT middleware, the Note model, `index.ts` with koa-json-error 3.1.2 and its formatting defaults) for the
  mock; the upstream pages linked in `mappings/README.md`.

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: node-sass 4.14.1 has no binding for node 16 or later, nor for arm64, and the judge installs with scripts off.
  The build runs CRACO under node 14.21.3 with the binding passed through `SASS_BINARY_PATH`, both fetched and checked by sha256
  (`examples/koa-react-notes/build-original.sh`). Rule: `pre-port.01`.
- 2. Before the port: the original's build writes `build/service-worker.js` and `precache-manifest.<hash>.js` (react-scripts 3
  generates them on every build), but `src/index.tsx` never imports or registers a service worker (`grep -rnF serviceWorker src`
  finds nothing). Nothing to port. Rules: `pre-port.06`, `docs.02`.
- 3. Before the port: `craco.config.js` holds four behaviours the default build does not have: the `@` alias (webpack), CSS Modules
  `localsConvention: "camelCase"` (`Nav.tsx` reads `styles.navbarButton` for `.navbar-button`), the stylelint webpack plugin, and
  Jest's `moduleNameMapper` for `@`. Rules: `pre-port.04`, `build.02`, `build.03`, `build.05`, `test.03`.
- 4. Before the port: `craco build` prints "The following changes are being made to your tsconfig.json file: compilerOptions.paths
  must not be set (aliased imports are not supported)", yet the checkout stays clean: the `paths` live in `tsconfig.paths.json`,
  which `tsconfig.json` extends, so react-scripts does not see them. The alias works only through CRACO's webpack config. Rule:
  `build.03` (a Vite port needs the alias in `vite.config` and `paths` for the editor).
- 5. Before the port: `.env.production` sets `REACT_APP_API_URL=""`, so the deployed build calls `/api/v1` on its own origin and the
  host (`netlify.toml`) forwards it to the API; a variable set in the shell wins over the file, which is how the proof points the
  original at the mock without changing a file. Rules: `env.02`, `build.08` (the forwarding is the host's, not a dev proxy).
- 6. First capture of the original: the home page loaded fifteen shields.io badges from the network (live star counts, GitHub and
  X logos). The built JavaScript of both sides now points them at a closed local port (`offline/apply.sh`); the page shows their alt
  texts.
- 7. Second capture: every sign-in of the second run (`original-b`) failed. The mock had stored the new password of `reset-ok`, the
  last state of the first run. Signup and reset now answer as the API does but store nothing; the notes still return to the fixture
  at each sign-in.
- 8. First capture: the sign-in states failed on the phone while the same state passed alone; another lane's mock held port 18095
  on this Mac at that time. The local capture now refuses to start while the port is taken.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.04: from entry 3
- pre-port.06: from entry 2
- docs.02: from entry 2
- build.02: from entry 3
- build.03: from entries 3 and 4
- build.05: from entry 3
- build.08: from entry 5
- env.02: from entry 5
- test.03: from entry 3

## Not turned into rules

- Entry 6: a remote image of this application's home page; the substitution belongs to the proof rig, the same on both sides.
- Entry 7: a property of our mock, not of a port.
- Entry 8: local tooling on a shared machine.
