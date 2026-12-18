---
when: phase=scaffold|port|fix, mode=web, area=build
level: must
check: review
evidence: https://vite.dev/guide/features
---
# react-scripts (and CRACO) to Vite: the build

Rules written from the upstream pages before the first port; the port log confirms or corrects each one.
Upstream: [CRA Sass](https://create-react-app.dev/docs/adding-a-sass-stylesheet/), [Vite features](https://vite.dev/guide/features),
[Vite build](https://vite.dev/guide/build), [Vite server options](https://vite.dev/config/server-options).

| id | Create React App | Vite | Why |
|---|---|---|---|
| build.01 | `react-scripts build` (or `craco build`, `react-app-rewired build`) writes `build/` | `vite build` writes `dist/` unless `build.outDir: "build"` | Deploy scripts, Dockerfiles and hosts that copy `build/` find nothing. |
| build.02 | Read `craco.config.js` / `config-overrides.js` first: every alias, loader option, plugin and Jest setting in it | One line each in `vite.config.ts` (or the test config), or a note why it is dropped | CRACO and rewired configs change webpack silently; each entry is behaviour the default Vite config does not have. |
| build.03 | webpack alias (`"@": path.resolve("src")`) or `baseUrl: "src"` absolute imports | `resolve.alias` with the same keys, and `paths` in `tsconfig.json` for the editor | **calibrated** (Vite 8.4): Vite 8 also resolves script imports from the `paths` of the tsconfig (here through `extends`), so a missing alias builds; without both it stops ("failed to resolve import @/..."). Sass imports do not use `paths`: keep the alias for `~@/` (`build.04`). |
| build.04 | `@import "~bootstrap/scss/bootstrap"` and `~@/...` in Sass | Two `resolve.alias` entries, in this order: `{ find: /^~@\//, replacement: "<abs>/src/" }`, then `{ find: /^~(?=[^/])/, replacement: "" }` | **calibrated** (Vite 8.4, Sass 1.109). Without them the build stops: "Can't find stylesheet to import" at `~sanitize.css/forms`. Aliases do not chain: `~@/x` rewritten to `@/x` is not resolved again ("rewrote ~@/... but was not an absolute path"). `@import "~x.css"` passes Sass as plain CSS and is inlined by Vite through the same alias. |
| build.05 | CSS Modules with a camelCase locals convention (CRACO `css.loaderOptions.localsConvention: "camelCase"`) | `css.modules.localsConvention: "camelCase"` | Without it `styles.navbarButton` for `.navbar-button` is `undefined`: no build error, the element loses its class. |
| build.06 | `node-sass` (libsass) | `sass` 1.x (Vite 8's peer range is `^1.70.0`; Sass 2 is refused by npm) | **calibrated**. Dart Sass rejects what libsass accepted: `@media screen and(-ms-high-contrast: active)` stops the build with "Expected whitespace"; add the space. `@import` and `darken()` still work in 1.x but print deprecation warnings (Sass 3 removes them). |
| build.07 | The build fails on a TypeScript error (react-scripts type-checks) | `tsc --noEmit && vite build` as the build script | Vite "does NOT perform type checking": a type error ships. A current TypeScript finds errors the old one passed (TypeScript 3.8 to 5.9: `unknown` catch variables, TS2783 attributes before a spread that overwrites them, an untyped `useParams()`): set `useUnknownInCatchVariables: false` and make type-only fixes that keep the runtime the same. |
| build.09 | React older than 16.14 (no `react/jsx-runtime`) | `react({ jsxRuntime: "classic" })` | **calibrated** (plugin-react 6.3). With the default automatic runtime the build stops: "failed to resolve import react/jsx-runtime". |
| build.10 | `package.json` without `"type"` (CommonJS) | Keep it so; name the config `vite.config.mts` | **calibrated**. With `"type": "module"` (to silence Vite's "ESM syntax in a file loaded as CommonJS" warning) Vite 8 gives a default import of a CommonJS library that sets `__esModule` its whole `module.exports`: `import ErrorBoundary from "react-error-boundary"` became an object and every page was blank (React error #130). |
| build.11 | The original's lockfile | Copy `package.json` and the lockfile, `npm uninstall` the CRA tooling, `npm install -D` the Vite tooling | **calibrated**. Runtime libraries stay at the versions the original shipped (react-bootstrap 1.0.1, not the 1.6 its `^` range allows today); a fresh install changes the page. Peer ranges may force type packages up (`@types/node` 13 to 22 for Vite 8). |
| build.12 | `.eslintrc` that `extends: ["react-app"]` | Install `eslint-config-react-app` yourself, or drop the entry | The config came with react-scripts; after its removal the lint step cannot load its config. |
| build.08 | `"proxy"` in `package.json` or `src/setupProxy.js` | `server.proxy` in `vite.config.ts` | Dev server only on both sides ("only has effect in development"; Vite: "only applied to dev"). The built application calls the address it was built with. |
| build.13 | A Sass function that interpolates a colour keyword into a name (`var(--#{$c})` called with `black`) | Reproduce libsass: where it printed the keyword as a shorter hex (`black` `#000`, `white` `#fff`, `yellow` `#ff0`), the declaration it made was invalid; emit `unset` there | **calibrated** (koa-react-notes, port log entry 18). libsass wrote `var(--#000)`, which the browser ignores, so the text inherited its colour; Dart Sass writes `var(--black)`, which applies. Compare the compiled CSS of both builds for `var(--#`. |
