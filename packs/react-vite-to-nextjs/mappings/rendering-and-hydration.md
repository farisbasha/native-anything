---
when: phase=port|fix, mode=web, area=render|head|assets
level: should
check: review
evidence: https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/index.html
---
# Rendering, hydration and the document

| id | Vite SPA | Next.js | Why |
|---|---|---|---|
| render.01 | Anything that differs between the server and the browser: `new Date()`, `Date.now()`, `Math.random()`, `toLocaleString()` without a pinned `timeZone`, `window.innerWidth`, `matchMedia` | Render the stable value first and the real one after mount (state set in an effect), or pin the input (`timeZone: "UTC"`) | React compares the first browser render with the server HTML and warns on a difference (and may patch it). **Not exercised:** the sample renders dates only from data fetched in the browser, so the server HTML has none. |
| render.02 | Random ids or keys | `useId()` | The server and the browser then agree. Not exercised. |
| render.03 | `<div id="root">` in `index.html` | Keep `<div id="root">` around the body in the root layout | The element tree and any `#root` selector keep their shape. |
| render.04 | `<title>`, `<meta>`, `<link rel="icon">` in `index.html` | `export const metadata` and `viewport` in the root layout | Titles that change per route: `generateMetadata` in a server page. **Not exercised:** the sample sets one title and never changes `document.title`. |
| render.05 | Third-party `<link>` tags (fonts, icon fonts) | The same tags in `<head>` of the root layout, not `next/font` | `next/font` downloads and re-serves the font files: different files, different pixels. Keep the original's tags until a pixel check on both says otherwise. |
| render.06 | `import avatar from "./a.jpeg"` (a URL string in Vite) | An object: use `avatar.src` | Next gives `{ src, width, height }`. Passing it as `src` renders `[object Object]`. |
| render.07 | `<img>` | `<img>`; `next/image` only after a pixel run shows the same pixels | `next/image` adds wrappers, srcsets and lazy loading, and needs `unoptimized` in an export. Not exercised: the sample's images are avatars from the API. |
| render.08 | `<React.StrictMode>` | Nothing: `reactStrictMode` is on in the App Router | Effects run twice in development only. |
