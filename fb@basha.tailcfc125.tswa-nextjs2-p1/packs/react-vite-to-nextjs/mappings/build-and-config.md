---
when: phase=plan|scaffold|port|prove, mode=web, area=build|config
level: should
check: review
evidence: packs/react-vite-to-nextjs/examples/conduit/build-port.sh
---
# Build and configuration

| id | Vite SPA | Next.js | Why |
|---|---|---|---|
| config.01 | `vite build` writes `dist/` | `output: "export"` in `next.config.mjs` writes `out/` | **calibrated** (Next 16.5.2). The proof loads a plain folder. Toggle it with an env var (`NEXT_OUTPUT=export`) so the same code also builds for `next start`. |
| config.02 | One `index.html`, the host falls back to it | One `.html` per route (`login.html`, `article/x.html`), `404.html`, and `.txt` payloads for client navigation | The host must serve `/login` from `login.html` (or set `trailingSlash: true` for `login/index.html`) and unknown paths from `404.html`. A host that only knows the SPA fallback shows the home page for every deep link. |
| config.03 | `server.proxy`, `headers`, `redirects` in the dev server | `rewrites`, `redirects`, `headers` in `next.config` for `next start` only | They do not exist in an export: configure the host. |
| config.04 | `vite` and plugin dev dependencies | None: `next`, `react`, `react-dom` and the app's libraries | `@vitejs/plugin-react*` and `vite` go. The unchanged libraries (the sample: axios, markdown-to-jsx, react-paginate) keep working. |
| config.05 | `npm run build` of a lockfile | `npm ci` then `next build`; `RWA_FRESH=1` installs without the lockfile | The proof builds the port without a token. The API the pages list at build time must be running for that build (routing.06). |
| config.06 | Runs in any browser version Vite targets | Next 16 needs Node 20.9 or later | Check `node --version` before the first build. |
| config.07 | `vite preview` of `dist/` | `next start` of the build: `.next`, production `node_modules`, `public/`, `package.json`, `next.config.mjs`, moved as one archive | **calibrated** (`examples/tennis-shop/build-port.sh`). An artifact upload drops hidden folders such as `.next`, so pack them. Pin `turbopack.root` and `outputFileTracingRoot` when the application sits inside another repository, or Next.js picks the outer lockfile as the root. |
