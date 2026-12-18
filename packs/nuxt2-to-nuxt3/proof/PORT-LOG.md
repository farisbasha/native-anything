# Port log: nuxt2-to-nuxt3

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done nuxt2-to-nuxt3` checks this file.

## What I read

- Before the port: every file of nuxt/hackernews at `8b4413eb` (pages, layout, components, store, plugins, `common/`,
  `server/api/`, `nuxt.config.js`, `package.json`, `yarn.lock`), the `.nuxt/` folder its build writes (the router, the built-in
  error page, `workbox.js`, `static/sw.js`); the Nuxt 3 migration guide at v3.21.11 (`docs/7.migration/*`), the pages for
  `useAsyncData`, `useRequestURL`, `server/` and `pages/`; the Hacker News API README for the mock's shapes.

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: the original builds from its `yarn.lock` (yarn 1.22, `--ignore-scripts`) under node 16.20.2 in 48 s on
  macOS; `nuxt build` of 2.15.6 needs no OpenSSL flag there. Rule: `pre-port.01`.
- 2. Before the port: the server routes read `https://hacker-news.firebaseio.com/v0` from a constant in
  `server/api/hn/index.ts`; that one line is changed to the mock in the rig's Dockerfile, which checks the line first. Rule:
  `pre-port.03`.
- 3. Before the port: every thrown error of the h3 app (`createError` 422 for a bad feed or page, the `TypeError` of an unknown
  item or user) is passed to `onError: console.log`, which replaces h3's own error answer: the request stays open until the client
  gives up, and a server-rendered page that needs it never loads. Rules: `pre-port.06`, `server.03`.
- 4. Before the port: the server renders "3 hours ago" from its own clock, so a capture with the page clock frozen alone would
  differ from the real date; the rig fixes both servers' `Date` with a preload (`rig/clock.cjs`). Rule: `pre-port.04`.
- 5. Before the port: the feed route slices `page * 10` to `page * 10 + 10`, so page 1 shows stories 11 to 20 and a feed with
  fewer than eleven stories shows only the spinner. Kept as the original's behaviour (`show-empty`). Rule: `per-unit.02`.
- 6. Port, first local run (macOS, Chrome 159 headless, desktop, the original and the port side by side): every state failed the
  structure check by 2 to 4 px. Measured: the header links stood 4 px further left and "more >" was 52 px wide instead of 48.
  Cause: Vue 2's compiler kept one space where the template had whitespace with a line break between two tags; Vue 3's default
  `condense` drops it. `vue.compilerOptions.whitespace: 'preserve'` in `nuxt.config.ts`; rerun: 21 of 21 pass at desktop.
  Rule: `build.01`.
- 7. Same run: the item page showed only the top-level comments. The recursive component rendered itself as `<comment>`, which a
  Vue 3 template resolves to Vue's built-in `Comment` node (`<!---->` in the server HTML). The component now imports itself under
  another name. Rule: `comp.01`.
- 8. Same run, `item-from-list`: News stayed bold (aria-current) after the click from the feed to an item. The header's links read
  `useRoute()` inside the layout, which keeps the route the layout was last rendered for; reading `useRouter().currentRoute` (what
  `<RouterLink>` reads) fixed it. Rule: `comp.02`.
- 9. Same run, console check: `invalid-feed` logged "[nuxt] error caught during app initialization ... Page Not Found: /nope" in
  the port only. Nuxt 3 runs `validate` again in the browser while it takes over the 404 page the server rendered, and the second,
  fatal error is logged. `validate` now passes while hydrating an error the server already set. Rule: `pages.08`.
- 10. Same run, while porting the header: Vue Router 4 marks a link active only for the same route record and params, so `/news`
  would not be active on `/news/2` (one record, `[feed]/[[page]]`); Vue Router 3 compared path prefixes. The links go through
  `AppLink`, which applies Vue Router 3's rule. Rule: `pages.07`.
- 11. Phone run: 6 item states differed by 20 to 116 px (largest cluster 0). Measured on a crop: the underline of the author link
  ended under the name in the port and one space later in the original. Vue 2 kept the whitespace around `{{ }}` inside an element
  (`<a>\n  ada_l\n</a>`); Vue 3 trims it even with `whitespace: 'preserve'` (checked with `@vue/compiler-dom` on both modes).
  The two underlined author links write the space into the expression. Rule: `comp.03`.
- 12. A local loop mistake, not a port bug: a second port server could not bind its port and the first one, from an older build,
  kept answering with addresses of files the new build had removed, so nothing hydrated (collapse did nothing, links reloaded the
  page). Found by requesting the page's scripts (404). The loop now refuses to start when the port is taken.
- 13. While checking captures: on `/news/3`, "< prev" leads to `/news/2` with the spinner and no story, in the original too. Its
  page watch only prefetches the next page and never loads the current one (page 2 was not prefetched from page 3). Kept as the
  original's behaviour (`news-prev`). Rule: `per-unit.02`.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.03: from entry 2
- pre-port.06: from entry 3
- server.03: from entry 3
- pre-port.04: from entry 4
- per-unit.02: from entries 5 and 13
- build.01: from entry 6
- comp.01: from entry 7
- comp.02: from entry 8
- pages.08: from entry 9
- pages.07: from entry 10
- comp.03: from entry 11

## Not turned into rules

- 12: a mistake of my local loop (a stale server), not of the pair.
