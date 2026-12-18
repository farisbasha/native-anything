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
| build.03 | webpack alias (`"@": path.resolve("src")`) or `baseUrl: "src"` absolute imports | `resolve.alias` with the same keys, and `paths` in `tsconfig.json` for the editor | Vite resolves neither CRACO aliases nor `baseUrl` imports by itself. |
| build.04 | `@import "~bootstrap/scss/bootstrap"` and `~@/...` in Sass | Check the build output: an import Vite does not resolve fails the build or stays as text | CRA documents `~` ("to resolve modules from node_modules"); Vite's features page does not mention `~`, only that "Vite aliases are also respected". |
| build.05 | CSS Modules with a camelCase locals convention (CRACO `css.loaderOptions.localsConvention: "camelCase"`) | `css.modules.localsConvention: "camelCase"` | Without it `styles.navbarButton` for `.navbar-button` is `undefined`: no build error, the element loses its class. |
| build.06 | `node-sass` | `sass` | node-sass is deprecated and has no binding for current Node versions or arm64. |
| build.07 | The build fails on a TypeScript error (react-scripts type-checks) | `tsc --noEmit` before `vite build` | Vite "does NOT perform type checking": a type error ships. |
| build.08 | `"proxy"` in `package.json` or `src/setupProxy.js` | `server.proxy` in `vite.config.ts` | Dev server only on both sides ("only has effect in development"; Vite: "only applied to dev"). The built application calls the address it was built with. |
