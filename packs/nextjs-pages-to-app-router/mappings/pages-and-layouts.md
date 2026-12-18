---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# Pages and layouts

Upstream rules (**docs**) until the first application's proof confirms them. Quotes are from the migration guide.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| layout.01 | `pages/_app.tsx` and `pages/_document.tsx` | one `app/layout.tsx` that renders `<html>` and `<body>` with the attributes and classes `_document` set (`lang`, `className`, `data-*`) | "The root layout replaces the `pages/_app.tsx` and `pages/_document.tsx` files." An attribute left on the old `<Html>` (a daisyUI `data-theme`) changes every page. |
| layout.02 | providers in `_app` (`SessionProvider`, a theme, a toaster, `appWithTranslation`) | one `'use client'` providers component rendered by the root layout | "If you are using any React Context providers, they will need to be moved to a Client Component." |
| layout.03 | `Page.getLayout = (page) => <X>{page}</X>`, with a default layout in `_app` | a `layout.tsx` per group of pages; route groups (`(account)`, `(auth)`) where pages at the same depth use different layouts | The guide replaces the pattern with nested layouts; a page that had its own `getLayout` must not inherit the default one. |
| layout.04 | global CSS imported in `_app` | the same imports, in the same order, in the root layout | "You'll also need to import your global styles in your `app/layout.js` file"; the order decides which rule wins. |
| layout.05 | `<Head><title>…</title><link rel="icon"/></Head>` | `export const metadata` (or `generateMetadata` for a translated or computed title) | "In the `app` directory, `next/head` is replaced with the new built-in SEO support." |
| layout.06 | `pages/404.tsx` | `app/not-found.tsx` | "`pages/404.js` has been replaced with the `not-found.js` file." |
| layout.07 | a page component (a client component) | the same component behind `'use client'`, imported by a server `page.tsx` that passes it the props `getServerSideProps` returned | "Pages in the `app` directory are Server Components by default"; the guide's two steps keep behaviour closest to the old page. |
| layout.08 | `tailwind.config.js` `content` with `./pages/**` | add `./app/**` | Without it the classes used only under `app/` are not generated. |
| layout.09 | `<div id="__next">` that the Pages Router mounted into, with CSS on `#__next` (`h-full`) | keep `<div id="__next">` in the root layout | The height chain `html > body > #__next > min-h-full` of the auth layout breaks without it (port log 11). |
| layout.10 | `pages/500.tsx`, served at `/500` and for server errors | `app/error.tsx` with the same markup; no `app/500` route | `next build` of Next.js 15.5 fails on an `app/500` route (`rename .next/export/500.html`): the path is kept for its own error page. |
| layout.11 | a page that only loaded translations in `getStaticProps` and reads the query (`/teams?newTeam=true`) | keep it static and put the component that calls `useSearchParams` in `<Suspense>` | `next build` refuses `useSearchParams` outside Suspense in a prerendered page; the settled page is the same. |

