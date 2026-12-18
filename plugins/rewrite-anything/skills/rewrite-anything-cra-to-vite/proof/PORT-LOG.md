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
- 9. Port, dependencies: `package.json` and the lockfile copied from the original, then `npm uninstall` of react-scripts, CRACO,
  node-sass, Storybook, ESLint and stylelint packages and `npm install -D` of Vite 8.4, `@vitejs/plugin-react` 6.3, Sass, Vitest 5.1,
  jsdom. Every runtime library stays at the version the original's lockfile shipped (React 16.13.1, react-bootstrap 1.0.1, axios
  0.19.2, Formik 2.1.4). npm refused Vite 8 twice on peer ranges: `@types/node` 13 (moved to 22) and Sass 2.1 (Vite's optional peer is
  `^1.70.0`, so Sass 1.109). Rules: `build.06`, `build.11`.
- 10. Port, variables: four reads (`REACT_APP_API_URL`, `REACT_APP_URL`, `REACT_APP_GA_TRACKING_ID`, `NODE_ENV` three times) became
  `import.meta.env.VITE_*` and `import.meta.env.MODE`; the three `.env*` files renamed their keys; `src/react-app-env.d.ts` became
  `src/vite-env.d.ts` with the three names typed; `build-port.sh` sets `VITE_API_URL`. `grep -rnF process.env src` finds nothing.
  Rules: `env.01`, `env.02`, `env.03`, `env.05`.
- 11. Port, `index.html` moved to the root with every `<meta>` and `<link>` of `public/index.html`, `%PUBLIC_URL%` dropped, the module
  script added. Rules: `html.01`, `html.02`.
- 12. First `vite build`: "Can't find stylesheet to import" at `@import "~sanitize.css/forms"`. A `resolve.alias` entry that strips a
  leading `~` fixed the node_modules imports, but `~@/assets/...` in two CSS Modules then failed with "rewrote ~@/... to @/... but was
  not an absolute path" and ENOENT: aliases do not chain. A first entry `^~@/` to the absolute `src/` fixed it. Rule: `build.04`
  (corrected: it said only "check the build output").
- 13. Second build: Dart Sass stops at `@media screen and(-ms-high-contrast: active)` in `_main.scss` ("Expected whitespace"); libsass
  accepted it. One space added. Rule: `build.06`.
- 14. Third build: "failed to resolve import react/jsx-runtime". React 16.13 has no automatic JSX runtime (16.14 added it); every file
  already imports React (tsconfig `"jsx": "react"`). `react({ jsxRuntime: "classic" })`. New rule `build.09`.
- 15. `tsc --noEmit` with TypeScript 5.9 (3.8 cannot read the `@types/node` that Vite 8 needs): 14 errors, none at run time:
  `unknown` catch variables (`useUnknownInCatchVariables: false`), TS2783 `type`/`name` attributes before a `{...props}` spread that
  overwrites them (removed: the spread always wins, so the DOM is the same), an untyped `useParams()` (typed). Rule: `build.07`.
- 16. The original's two Jest test files run under Vitest with `environment: "jsdom"`, `globals: true`, `setupFiles` and no other
  change: 5 of 5 pass. The `@` alias of the Vite config serves them (no `moduleNameMapper`). Rules: `test.01`, `test.02`, `test.03`.
- 17. First capture of the port: 22 of 30 states not captured, every page blank with React error #130 ("Element type is invalid ...
  got: object" at `<ErrorBoundary>`). I had set `"type": "module"` in `package.json` to quiet Vite's warning about ESM syntax in a
  config loaded as CommonJS; in an ESM package Vite 8 gives `import ErrorBoundary from "react-error-boundary"` (CommonJS with
  `__esModule`, `exports.default`) the whole `module.exports`. Back to CommonJS, config renamed `vite.config.mts`; the pages render. No
  number was taken from that capture. New rule `build.10`.
- 18. **First complete local run** (macOS, Chrome 159, captures of the original from the pre-registration, kept in
  `results/first-local-run.*`): **32 of 60**. All 28 failures are one finding: every form label (`.input-wrapper__label`, "Username",
  "Title", ...) is #000000 in the port and #0f3556 in the original (dE 32), on both viewports; positions, sizes and texts match. Measured
  in the compiled CSS before any change: the original has `color:var(--#000)`, the port `color:var(--black)`. `colors(black)` returns
  `var(--#{$color-name})`; libsass printed the colour keyword `black` in its shortest form `#000` (also `white` as `#fff`, `yellow` as
  `#ff0`; `red`, `blue`, `green`, `orange` stay names), giving a custom property that cannot exist, so the declaration is invalid at
  computed-value time and the label inherits the body colour. Dart Sass keeps the name: `var(--black)` is defined, black. One
  hypothesis, one change: `colors()` returns `unset` where libsass shortened the keyword (`_color.scss`): the compiled CSS now has 8
  `unset` where the original had 8 `var(--#...)`, and the same `var(--red)`, `--green`, `--orange`, `--purple`. New rule `build.13`.
- 19. **Final local run** after entry 18's one change (same machine, same captures of the original, the port rebuilt and captured
  again): **60 of 60**, worst pixel difference 0 px, noise floor 0 px, no console error on either side. Kept in `results/local-run.*`.
- 20. First hosted run of the planted defects (run 50221305767): the runner stopped at its fourth row, because it still named
  `vite.config.ts` after entry 17 renamed it. Fixed in `mutants.sh`; its first three rows were the same in the rerun. Not a rule.

- 21. Planted defects, hosted run 50225469244 (both viewports): 10 of 15 caught, the control passes. Two misses that were expected to
  be caught: removing the three `~sanitize.css` imports changes no state (Bootstrap 4's reboot sets the same base rules), and leaving
  the `@` alias out still builds: Vite 8 resolves `@/...` from the tsconfig `paths` (checked by hand: with the tsconfig `extends`
  removed as well, the build stops at "failed to resolve import @/components/..."). Rule `build.03` corrected. One catch comes from the
  capture's static server, which stops with `URIError: URI malformed` on `%PUBLIC_URL%/favicon.ico`; reported, not a rule.

- 22. The pack measured 1.1 MB (`rwa pack check --strict` warns above 1 MB, and a verified pack must pass strict). The port's ten
  binary files (four Quicksand fonts, four images, two icons, 0.56 MB) are byte-identical to the original's at its pin, so they are no
  longer copied: `fetch-assets.sh` fetches them from the pinned commit and checks each sha256 before the build (`build-port.sh`,
  `mutants.sh`). The two local reports are stored without indentation. Not a rule.
- 23. Security update of the port's dependencies (the original stays at its pin). `npm audit --omit=dev` listed 17 advisories, all
  in versions the original's 2020 lockfile carried. `npm audit fix` (no `--force`) moved only transitive packages inside their
  ranges: lodash and lodash-es 4.17.15 to 4.18.1, moment 2.26.0 to 2.31.0 (through antd, which no page imports), path-to-regexp
  1.8.0 to 1.9.0 (React Router 5), property-expr 2.0.2 to 2.0.6 (Yup), @babel/runtime 7.10 to 7.29, decode-uri-component,
  ansi-regex, path-parse, and @testing-library/jest-dom 5.9 to 5.17. Three direct dependencies needed a new major: axios 0.19.2 to
  1.22.0 with axios-auth-refresh 2.2.6 to 5.0.2 (its peer is `axios >= 1`), and uuid 7.0.3 to 14.0.3 (ESM only; ships its types,
  so `@types/uuid` is dropped). Checked before the change: the port uses `axios.create({ baseURL })`, `defaults.headers.common.
  Authorization`, flat `params` on the notes list, `error.response.data` and `.status`; uuid only `v4()` for input ids that no state
  shows. One type-only change: axios 1.x types `response.data` as `unknown` (`AxiosError<any>` in `common/api.ts`). React, React
  Router, react-bootstrap, Bootstrap, Formik, Yup and the toasts keep their versions. `npm audit --omit=dev`: 0 vulnerabilities;
  `tsc --noEmit` clean; Vitest 5 of 5. Full local proof re-run on this port (entry 24). Rule `build.14`.
- 24. Local proof of the updated port (same machine and captures of the original): **60 of 60**, 0 px, no console error. The report in
  `results/local-run.*` is now this run. The hosted run on `main` of the port before the update (run 50235015187, judge `8b3efdd6`,
  Chrome 158) passed 60 of 60 and is in the ledger; the updated port gets its own hosted run after the merge.
## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.04: from entry 3
- pre-port.06: from entry 2
- docs.02: from entry 2
- build.02: from entry 3
- build.03: from entries 3, 4 and 21
- build.05: from entry 3
- build.08: from entry 5
- env.02: from entry 5
- test.03: from entries 3 and 16
- test.01: from entry 16
- test.02: from entry 16
- build.04: from entry 12
- build.06: from entries 9 and 13
- build.07: from entry 15
- build.09: from entry 14
- build.10: from entry 17
- build.11: from entry 9
- build.13: from entry 18
- build.14: from entry 23
- env.01: from entry 10
- env.03: from entry 10
- env.05: from entry 10
- html.01: from entry 11
- html.02: from entry 11

## Not turned into rules

- Entry 6: a remote image of this application's home page; the substitution belongs to the proof rig, the same on both sides.
- Entry 7: a property of our mock, not of a port.
- Entry 8: local tooling on a shared machine.
- Entry 20: a mistake in our own runner.
- Entry 22: the size of this pack.
