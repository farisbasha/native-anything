---
when: phase=scaffold|port|fix, mode=web, area=styles|assets
level: should
check: review
evidence: https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/styles.css
---
# Styles and assets

| id | Vite SPA | Next.js | Why |
|---|---|---|---|
| styles.01 | Global CSS imported in `main.jsx` (`import "./styles.css"; import "./index.css"`) | The same imports, in the same order, in the root layout | The cascade follows import order. The sample has two files that both style `header` and `.pagination`: reversed order would change pixels. |
| styles.02 | CSS Modules | The same `*.module.css` files | Supported unchanged. Not exercised. |
| styles.03 | Tailwind | Its PostCSS plugin and `@import "tailwindcss"` in the global file | Not exercised. Class order inside `className` does not matter; the order of the generated CSS does, so check the strict pixel run. |
| styles.04 | `public/` | `public/`, unchanged | Same URLs (`/favicon.ico`, `/manifest.json`). A `base` path in `vite.config` is `basePath` in `next.config`. |
| styles.05 | Imported assets (`import x from "./x.svg"`, `?url`, `?react`) | Static imports of images give objects (render.06); SVG as a component needs a loader | Not exercised beyond the JPEG. |
| styles.06 | `@/` or other `resolve.alias` entries | `paths` in `jsconfig.json` or `tsconfig.json` | Same prefix, same files. |
