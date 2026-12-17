---
when: phase=scaffold|port|fix, mode=web, area=render|styles|assets
level: must
check: rwa web compare --pixel at the noise floor
evidence: examples/api-nextjs-to-laravel/port/resources/css/fonts.css
---
# Rendering, styles and fonts

| id | Next.js | Laravel | Why |
|---|---|---|---|
| styles.01 | Tailwind 4 through `@tailwindcss/postcss` and the original's `postcss.config.mjs` | the same plugin, version and config under Vite; copy `globals.css` as it is | `@tailwindcss/vite` 4.1.7 does not accept Vite 7, and another compiler path can order the CSS differently |
| styles.02 | `next/font/google` (`Manrope`, a hashed class) | copy the font files the original's build wrote (`.next/static/media`) and its `@font-face` rules, the fallback face with its metric overrides included; one class with the same `font-family` | without the fallback face every line moves until the font loads; check the font's licence (Manrope: OFL-1.1) |
| styles.03 | `metadata` and `viewport` exports | the same `<title>`, description and `<meta name="viewport">` (`maximum-scale=1`) in the Blade root view | the viewport line changes the phone layout |
| render.01 | the server render of a client component | the same component rendered by Inertia in the browser | the settled screen is what both proofs compare; say in the report that the HTML the server sends differs |
| render.02 | `Suspense` with `loading.tsx` | leave the skeleton out | the props arrive with the page, so there is nothing to wait for |
| render.03 | a server component that computes from the clock ("5 hours ago") | the controller sends its own time (`serverNow`) and the component measures from that | the browser's clock is not the server's; the proof freezes the browser clock |
| render.04 | `useFormStatus` and `pending` from `useActionState` | unchanged: the client function returns a promise | the button's "Loading..." state works as before |
