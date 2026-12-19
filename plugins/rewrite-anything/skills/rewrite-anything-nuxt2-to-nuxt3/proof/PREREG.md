# Pre-registration: nuxt2-to-nuxt3

Written 19 December 2026, **before any line of the port exists**. The original was cloned at its pin, built with its own lockfile
and started once against a throwaway stand-in for its upstream API, to read its pages, its API answers and its error paths. Nothing
was ported, and no commit of the same repository after the pin was opened (see "Candidates").

Why this pair: Nuxt 2 reached end of life on 30 June 2024 and still serves many server-rendered Vue sites. Nuxt 3 is a new
framework under the same name: Vue 3 instead of Vue 2, Nitro and h3 instead of the Connect server and `serverMiddleware`, Vite
instead of webpack 4, `useAsyncData`/`useFetch` instead of `asyncData` and the `fetch()` hook, Pinia instead of the `store/`
directory's Vuex, `useHead` instead of the `head` option and vue-meta, `definePageMeta` instead of `validate`/`middleware`/`layout`
options, `defineNuxtPlugin` instead of `export default (context, inject)`, file routes `[id].vue` instead of `_id.vue`, and new
module APIs (`@nuxtjs/axios` and `@nuxtjs/pwa` have no Nuxt 3 version).

## Application

- Repository: https://github.com/nuxt/hackernews
- Commit: 8b4413eb4388c3e0ac31cd53aa339084b604a9bd (10 June 2021, the last commit before the repository moved to Nuxt 3)
- Licence: MIT, `LICENSE` at that commit (copyright 2013-present, Yuxi (Evan) You)
- What it is and who uses it: "Nuxt Hacker News", the Nuxt team's own Hacker News reader and its long-time showcase (about
  1,440 stars, deployed at hn.nuxtjs.org): server-rendered feeds, item pages with nested comments and user pages, a Vuex store with
  lazy (optimistic) loading, two plugins (global filters; a global mixin that registers a store module), and an h3 API under
  `serverMiddleware` that reads the Hacker News Firebase API.
- Size: 14 source files (5 components, 4 pages, 1 layout, 2 plugins, the store, 2 helpers) and a 5-file h3 API; about 1,000 lines.
  4 page routes, 3 API routes; 21 states compared at 2 viewports, 42 results; 40 API requests.
- Candidates you looked at and why you did not use them:
  - nuxt-community/hackernews-nuxt-ts (MIT, archived 2020): a TypeScript copy of the same application with class components;
    the original is the more used one.
  - pocojang/nuxt-realworld (about 210 stars) and wiwimouse/nuxt-realworld-app: RealWorld clients with route middleware and a
    store, but neither has a LICENSE file.
  - nuxt/nuxtjs.org (the old Nuxt 2 documentation site, MIT): built on `@nuxt/content` and many modules, its pages are documents;
    the proof would mostly compare Markdown rendering.
  - The same repository after the pin (`7a37f90c` "migrate to nuxt3" onward) is the Nuxt team's own Nuxt 3 version of this
    application, the answer to this exercise. It is not opened: the port is written from the pinned Nuxt 2 source, this pack and the
    Nuxt 3, Nitro, h3, Pinia and Vue 3 documentation. The port log lists every page read.

| Nuxt 2 feature | Where in the original |
|---|---|
| Server rendering, `nuxt build` / `nuxt start` (webpack 4, `@nuxt/vue-app` 2.15.6, Vue 2.6.12) | `package.json`, `yarn.lock` |
| `fetch()` hook (2.12 style, `this.$fetch`, `watch: { feed: '$fetch' }`) and the legacy `fetch(context)` with `redirect` | `pages/_feed/_page.vue`, `pages/item/_id.vue`, `pages/user/_id.vue`, `pages/index.vue` |
| `validate({ params })` returning false (a 404 page) | `pages/_feed/_page.vue` |
| Dynamic file routes `_feed/_page.vue`, `item/_id.vue`, `user/_id.vue`, an optional `page` parameter | `pages/` |
| Vuex `store/index.js` (state, mutations with `Vue.set`, actions using `this.$axios`, an axios `CancelToken`) | `store/index.js` |
| A store module registered by a plugin (`store.registerModule('swr')`) and a global `Vue.mixin` that calls `this.$fetch()` | `plugins/swr.js` |
| Global filters (`Vue.filter('host')`, `timeAgo`) | `plugins/filters.js`, used in 3 templates |
| `head` option and function (`titleTemplate`, `meta`, a canonical link from `$ssrContext.req.headers.host`) | `nuxt.config.js`, layout, pages |
| `loading: { color }` (the progress bar), `<nuxt nuxt-child-key>` | `nuxt.config.js`, `layouts/default.vue` |
| `@nuxtjs/axios` with `baseURL` (server) and `browserBaseURL` (browser) | `nuxt.config.js` |
| `@nuxtjs/pwa` (manifest, meta, icons, a Workbox service worker) | `nuxt.config.js` |
| `serverMiddleware`: an h3 0.2 app with lazy handlers mounted at `/api/hn`, a second Connect-style middleware setting `Cache-Control` | `server/api/` |
| A functional component with a render function, `<transition mode="out-in">`, a recursive component, `v-html` | `components/` |
| Stylus (`lang="stylus"`, `lighten()`) | every component |
| **Not exercised** | `asyncData`, route `middleware`, `nuxtServerInit`, store modules in files, `$auth`, `nuxt generate` (static), layouts other than the default, `error.vue` (the built-in error page is used) |

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), folder `examples/hackernews/`, plus an API proof of the server routes,
  folder `examples/api-nuxt2-to-nuxt3/` (card `harness/contrib/pack-api.md`). One Docker rig builds both sides for both proofs, as
  `nextjs-pages-to-app-router` does.
- The original is built with its own toolchain: its `yarn.lock` (yarn 1, install scripts off) under node 16.20.2, `nuxt build`,
  and started with `nuxt start` (`originalServer`). **One line of the checkout changes**: `baseURL` in `server/api/hn/index.ts`
  (`https://hacker-news.firebaseio.com/v0`) points at the offline mock. Everything else, `nuxt.config.js` included, is as pinned.
- Upstream API: `mock-api/`, an offline stand-in for the Hacker News Firebase API (`/v0/<feed>stories.json`, `/v0/item/<id>.json`,
  `/v0/user/<id>.json`; an unknown item or user is `null` with status 200, as Firebase answers), with **our own data**: invented
  titles, texts and users, generated from a fixed seed. Nothing is written; no reset is needed. Feeds: news 110 stories (all 10
  pages), newest 40, ask 25 (both pages), show 8 (fewer than one page), jobs 16.
- Clock: the page clock runs from 2 March 2026 12:00 UTC (`now` in the flow, `clock: running`). Both servers' `Date` is fixed to
  the same instant by a preload script of the rig, so "N minutes ago" written by the server equals the browser's (both render
  `timeAgo`), and the `swr` mixin's 30-second check compares the same clock. All fixture times are whole minutes before `now`.
- Both sides answer on the same address in turn (the canonical link is built from the request's `Host`). The original's server
  calls its own API at `http://localhost:3000/api/hn` during server rendering, so it listens on 3000 inside its container.
- Headless Chrome, phone 384 x 762 (`galaxy-a22-5g`) and desktop 1280 x 900, light, `pageChecks.console` on,
  `pageChecks.withoutJavaScript` for `news`, `item` and `user`. No photograph and no third-party logo in any state.

## What will be compared

Web: `examples/hackernews/flow.json`, 21 states, 42 results. Every state starts from a fresh page load.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| root-redirect | root-redirect | open `/` | legacy `fetch({ redirect })` on the server: 302 to `/news` |
| news | news | open `/news` | server-rendered feed (stories 11 to 20: the original slices from `page * 10`), filters, header with the active link; also without JavaScript |
| news-more | news-more | `/news`, tap "more >" | client navigation, the store's feed for page 2, the next-page prefetch |
| news-prev | news-prev | `/news/3`, tap "< prev" | the page watch, previous page |
| news-last | news-last | open `/news/10` | last page: "more >" disabled |
| news-out-of-range | news-out-of-range | open `/news/11` | the page replaces itself with `/news/1` after mounting |
| newest | newest | `/news`, tap "Newest" in the header | a feed change in the browser (`watch: { feed: '$fetch' }`) |
| ask-last | ask-last | open `/ask/2` | Ask HN items (no url: the title links to the item), a two-page feed |
| show-empty | show-empty | open `/show` | 8 stories and the slice from 10: the original shows the spinner and no item |
| jobs | jobs | open `/jobs` | job items: no author, no comment link |
| invalid-feed | invalid-feed | open `/nope` | `validate` false: Nuxt 2's built-in 404 page |
| item | item | open `/item/40011` | story with a host, nested comments, a deleted comment, `v-html`; also without JavaScript |
| item-collapse | item-collapse | `/item/40011`, tap the first "[-]" | the recursive comment's own state: "[+] N replies collapsed" |
| item-reopen | item-reopen | collapse, then tap "[+] ..." | the toggle back |
| item-from-list | item-from-list | `/news`, tap the comment link of story 40011 | the lazy (optimistic) item, then its comments loaded in the browser |
| item-ask | item-ask | open `/item/41021` | an item without url: the title is not a link, "0 comments" |
| item-job | item-job | open `/item/43011` | a job item |
| user | user | open `/user/ada_l` | the user page with `about` HTML; also without JavaScript |
| user-plain | user-plain | open `/user/plain_user` | no `about`, karma 0 shown as "-" |
| user-from-item | user-from-item | `/item/40011`, tap the author link | a user loaded in the browser |
| logo-home | logo-home | `/ask/2`, tap the logo | the index page's redirect run in the browser: back to `/news` |

API: `examples/api-nuxt2-to-nuxt3/`, the same rig, both sides side by side, every request sent to both.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| feeds | `GET /api/hn/<feed>?page=N`, every feed, its first and last page, one page past the end, no `page` | 16 requests | the slice, the empty list, the default page, item mapping (`by` to `user`, `score` to `points`, `kids` counted) |
| items | `GET /api/hn/item/<id>`: a story with nested and deleted comments, an Ask HN item, a job, a comment | 6 requests | the recursive fetch, field names, `comments` of a deleted comment |
| users | `GET /api/hn/user/<id>` with and without `about` | 4 requests | `created` to `created_time`, missing fields |
| methods | `POST`, `PUT` and `DELETE` on a feed, an item and a user | 6 requests | h3's `app.use` answers every method the same |
| headers | every answer above | | `Cache-Control: s-maxage=100, stale-while-revalidate`, `Content-Type` |
| no-answer | an unknown feed, `page=01`, `page=abc`, an empty item id, an unknown item, an unknown user, an empty user id, `/api/hn` itself | 8 requests | the original's h3 app sets an `onError` that only logs, so a thrown error is never answered: the client waits until it gives up. The port must not answer either |

Noise: not measured yet. The original was started once, against a throwaway mock, and gave the same pages and answers twice;
the hosted run measures the noise floor (the original against itself) for both proofs, and the criteria below hold whatever it is.

## Pass criteria

- Web: every state at both viewports (42 results) passes structure at the default same-browser tolerances, replica at the
  original's own noise floor (0 px if it stays clean), the console check and, for `news`, `item` and `user`, the check without
  JavaScript; no waiver, no ignore rule, no hand-typed tolerance; a state that is not captured fails.
- API: every request matches at the default comparators and normalisers with the noise runs on; no waiver.
- The port: Nuxt 3 (latest 3.x) with Vue 3 and `<script setup>`, Pinia (`@pinia/nuxt`) in place of Vuex, `useAsyncData` or
  `useFetch` in place of the `fetch()` hook, `definePageMeta({ validate })`, `useHead`/`app.head` in place of the `head` option,
  `defineNuxtPlugin`, Nitro server routes (`server/api/`) in place of `serverMiddleware`, `$fetch` in place of `@nuxtjs/axios`,
  Stylus kept or moved to plain CSS with the same rules. No `@nuxt/bridge`, no `@vue/compat`.
- At least twelve planted defects, written now (below), each caught or missed with a reason, plus an unchanged control copy that
  must pass.
- The proofs that count are the hosted runs on `main`. The application passes with 42 of 42 and 40 of 40; otherwise it is
  recorded as failed.

Planted defects, fixed before the port (each goes into a fresh copy of the finished port, one at a time):

| Id | Defect | State or request expected to show it |
|---|---|---|
| ssr-data-skipped | the feed page loads its data only in the browser (`server: false`) | news (without JavaScript) |
| validate-dropped | the feed page loses its `validate` | invalid-feed |
| index-redirect-dropped | the index page no longer redirects | root-redirect, logo-home |
| page-offset-fixed | the feed route slices from `(page - 1) * 10`, "fixing" the original | news, show-empty, feeds |
| out-of-range-kept | the feed page no longer replaces a page past the last one | news-out-of-range |
| host-keeps-www | the `host` helper keeps a leading `www.` | news |
| timeago-singular | `timeAgo` no longer adds the plural `s` | news |
| toggle-dead | the comment's toggle does not flip its own state | item-collapse |
| deleted-comment-shown | the comment loses `v-if="comment && comment.user"` | item |
| job-meta-shown | the item row loses its `type !== 'job'` checks | jobs |
| active-class-nuxt2 | the header style for the active link keeps only `.nuxt-link-active` (the Nuxt 2 class) | news |
| feed-watch-dropped | a feed change in the browser does not load the new feed | newest |
| comments-one-level | the comment no longer renders its children | item |
| user-client-only | `routeRules` render `/user/**` in the browser only (`ssr: false`) | user (without JavaScript) |
| lazy-nav-awaited | client navigation to an item waits for the data instead of showing the optimistic item | item-from-list: expected missed (the page ends the same) |
| title-template-dropped | `titleTemplate` is dropped | none: the document title is not compared (expected missed) |
| cache-header-swr | the API answers `s-maxage=10` (the pages' value) | headers |
| user-field-renamed | the user route returns `created` instead of `created_time` | users |
| errors-answered | the API answers its errors with a 422 or 500 body | no-answer |
| methods-get-only | the API routes answer only `GET` (`.get.ts` files) | methods |

Rules for the port: written from this pack's files, the application's source, the Nuxt 3 upgrade guide and API pages, and the DOM
the built original renders. No coordinate, size, colour or text value is taken from the original's captures or from a judge's
output: CSS comes from the original's Stylus and from the built-in pages of `@nuxt/vue-app` 2.15.6. The whole port is written before
anything is compared; the numbers of the first complete run are kept as they are. Every place where the pack was wrong or silent is
logged in `PORT-LOG.md`. No change to a comparator, a tolerance, the flow, the mock or these lists after the port starts, except as a
dated amendment below.

## Not compared

The document head (title, `titleTemplate`, meta tags, the canonical link: the captures read the body only), the PWA (manifest,
icons, the service worker: the original's `sw.js` loads Workbox from a CDN), the progress bar while a page loads, transitions
(switched off in captures), hover styles, scrolling, the `?refresh` query and the 30-second refetch of the `swr` mixin, the
"User not found." branch and the item and user pages of an unknown id (the original never answers: its API error is not sent, so
the page does not load), HTTP status codes and headers of the pages (only the API's are compared), HTTP/2 push and static file
cache headers, the SPA build (`build-spa`), the real Hacker News API, other browsers, dark mode.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

- 19 December 2026, after the port began. **What the original shows in three states.** Its captures (local, macOS) show that
  `news-prev` (`/news/3`, then "< prev") and `news-out-of-range` (`/news/11`, replaced by `/news/1`) end on the page navigation and
  the spinner with no story, like `show-empty`: the original's page watch only prefetches the next page and never loads the one it
  moved to (port log, entry 13). The rows stay as they are and are compared as they are; "previous page" in their "Why it matters"
  means the address and the navigation, not a list of stories. They are listed as weak states in `proof/README.md`.
- 19 December 2026, after the port began. **The methods group.** It has 6 requests: `POST` on a feed and on a user, `PUT` on an
  item, `DELETE` on a user, `PATCH` on a feed without `page`, and `HEAD` on a feed page (the table above names POST, PUT and DELETE
  only). The count, 40 requests, is unchanged.
- 19 December 2026, after the port began. **`methods-get-only`.** The port's server routes are one Nitro middleware that mounts the
  original's h3 app logic at `/api/hn` (mapping `server.02`), not files per method, so the defect is planted as "the middleware
  answers only `GET` and lets every other method fall through to the page renderer". Same expected request group (methods).
