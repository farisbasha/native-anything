# Mappings and their evidence

Written before the port of the first application, from the upstream pages linked below and the pinned source of
[examples/koa-react-notes](../examples/koa-react-notes/). The port of that application confirms or corrects them; each
correction is logged in [proof/PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [env-and-html.md](env-and-html.md) | `REACT_APP_*` to `VITE_*`, `.env` files and shell variables, `NODE_ENV`, `index.html` at the root, `%PUBLIC_URL%`, `public/` | Upstream: https://create-react-app.dev/docs/adding-custom-environment-variables/, https://create-react-app.dev/docs/using-the-public-folder/, https://vite.dev/guide/env-and-mode, https://vite.dev/guide/assets; sample: [.env.production](https://github.com/johndatserakis/koa-react-notes-web/blob/16036b6f5d8cf270c8ed72cd00377f7ed169ced9/.env.production), [public/index.html](https://github.com/johndatserakis/koa-react-notes-web/blob/16036b6f5d8cf270c8ed72cd00377f7ed169ced9/public/index.html) |
| [build.md](build.md) | `react-scripts`/CRACO to `vite build`, aliases, Sass `~` imports, CSS Modules locals, node-sass, type checking, the dev proxy | Upstream: https://create-react-app.dev/docs/adding-a-sass-stylesheet/, https://vite.dev/guide/features, https://vite.dev/guide/build, https://vite.dev/config/server-options; sample: [craco.config.js](https://github.com/johndatserakis/koa-react-notes-web/blob/16036b6f5d8cf270c8ed72cd00377f7ed169ced9/craco.config.js) |
| [tests.md](tests.md) | `react-scripts test` (Jest) to Vitest | Upstream: https://vitest.dev/guide/migration/jest; sample: [src/__tests__](https://github.com/johndatserakis/koa-react-notes-web/tree/16036b6f5d8cf270c8ed72cd00377f7ed169ced9/src/__tests__) |
| [not-exercised.md](not-exercised.md) | SVG components, service worker registration, `setupProxy.js`: **docs only**, the proved application uses none | Upstream: [CRA images and SVG](https://create-react-app.dev/docs/adding-images-fonts-and-files/), [vite-plugin-svgr](https://github.com/pd4d10/vite-plugin-svgr), [CRA PWA](https://create-react-app.dev/docs/making-a-progressive-web-app/), [CRA proxy](https://create-react-app.dev/docs/proxying-api-requests-in-development/) |
