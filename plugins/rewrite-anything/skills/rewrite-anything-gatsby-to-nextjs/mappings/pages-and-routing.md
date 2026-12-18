---
when: phase=port|fix, mode=app
level: must
check: review
evidence: packs/gatsby-to-nextjs/proof/PORT-LOG.md (entries 7, 10, 11); packs/gatsby-to-nextjs/examples/lumen/port/src/app/; packs/gatsby-to-nextjs/examples/lumen/port/scripts/copy-404.mjs
---
# Pages, routes and the browser APIs

| id | Gatsby | Next.js | Why |
|---|---|---|---|
| pages.01 | `createPages` in `gatsby-node` calls `createPage({ path, component, context })` | Write the same route table in the content step; one `app/[...path]/page.tsx` with `generateStaticParams` over it, `dynamicParams = false`, and a switch on the template | One place decides which pages exist, as `createPages` did; pagination context stays the same object. |
| pages.02 | Gatsby 5 `trailingSlash: "always"`: pages are `<path>/index.html` and `<Link>` writes `href` with a slash | `output: "export"`, `trailingSlash: true`, and a `Link` wrapper that adds the slash | Old addresses and every link end in `/`. |
| pages.03 | `<Link activeClassName>` marks the link to the current page with the class and `aria-current="page"` | The wrapper compares `usePathname()` (slash added) with its `href` | The sidebar menu shows the current page in another colour. |
| pages.04 | `createPage("/404")` gives `/404/index.html` and `/404.html`, no robots tag | Render `/404/` as a route, remove the `<meta name="robots" content="noindex">` Next.js adds, copy it to `404.html` after the build | Next.js marks its not-found page `noindex` and writes its own `404.html`. |
| pages.05 | A template's `Head` export | Render the same `<title>` and `<meta>` in the page; React 19 moves them into `<head>` | The order and the attributes of the metas stay as the original wrote them. |
| pages.06 | `gatsby-ssr` `onRenderBody`: `setHtmlAttributes`, `setPreBodyComponents`, the plugins' `setHeadComponents` | The same elements with the plugins' own strings in the root layout: `lang` on `<html>`, the script first in `<body>`, the rest in `<head>` | The theme script must run before the first paint; the head links are what crawlers read. |
| pages.07 | `gatsby-browser` `onRouteUpdate` | A client component with an effect on `usePathname()`, rendered once in the root layout | Runs after the first load and after every client-side navigation, as Gatsby's hook does. |
| pages.08 | `wrapRootElement` with a state provider; the theme kept in `localStorage` under the provider's key | A small module store (`useSyncExternalStore`) writing the same key and JSON | The inline script of the next full page load reads that key. |
| pages.09 | Gatsby's root `<div id="___gatsby"><div id="gatsby-focus-wrapper" tabindex="-1">` and its `RouteAnnouncer` ("Navigated to <first h1>") after a client-side navigation | Render the two wrappers and an announcer that does the same after each path change, never on the first load | The announcer is read by screen readers; the structure check finds it missing. |
| pages.10 | `gatsby-plugin-sass` CSS modules export class names in camelCase (`.sidebar-author` is `styles.sidebarAuthor`) and are imported as `import * as styles` | Rename the module selectors to camelCase and import the default; `sassOptions.loadPaths` = the project root for `@use "src/..."`; `turbopack.root` = the port folder | Next.js keeps names as written: every kebab-case class is `undefined` and the sidebar loses its styles. |
