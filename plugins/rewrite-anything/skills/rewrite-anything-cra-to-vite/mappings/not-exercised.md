---
when: phase=plan|port, mode=web
level: should
check: review
evidence: https://create-react-app.dev/docs/adding-images-fonts-and-files/
---
# Docs only: Create React App features the proved application does not use

No proved application of this pack uses these features, so no rule below has a proof run behind it. They come from the upstream
pages linked in each row; a second application that uses them should turn them into proved rules.

| id | Create React App | Vite | Why |
|---|---|---|---|
| docs.01 | `import { ReactComponent as Logo } from "./logo.svg"` (react-scripts 2 and later) | `vite-plugin-svgr`: `import Logo from "./logo.svg?react"` (its default `include` is `**/*.svg?react`) | Vite has no named `ReactComponent` export; a plain `.svg` import is a URL. Source: [CRA images](https://create-react-app.dev/docs/adding-images-fonts-and-files/), [vite-plugin-svgr](https://github.com/pd4d10/vite-plugin-svgr). |
| docs.02 | `serviceWorker.register()` with the CRA template's `src/service-worker.js` (Workbox InjectManifest) | A Workbox build step or `vite-plugin-pwa`, only when the original registers one | The worker is opt-in in CRA ("switching `serviceWorker.unregister()` to `serviceWorker.register()` will opt you in"). Source: [CRA PWA](https://create-react-app.dev/docs/making-a-progressive-web-app/). |
| docs.03 | `src/setupProxy.js` middleware | `server.proxy` entries, or a small dev-server plugin for custom middleware | Dev only on both sides. Source: [CRA proxy](https://create-react-app.dev/docs/proxying-api-requests-in-development/), [Vite server options](https://vite.dev/config/server-options). |
