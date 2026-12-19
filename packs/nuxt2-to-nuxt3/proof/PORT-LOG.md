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
- 14. Dependencies: `npm audit` on the port's lockfile listed 17 advisories (1 high: `tar`). `overrides` move `tar` to 8.1,
  `minimatch` to 11.0.18, `glob` to 15.0.8, `readdir-glob` to 4.0 and `css-what` to 8.1 (lockfile only, no local install); the
  hosted build and both proofs passed with them. Four moderate advisories remain on `nuxt`, `@nuxt/nitro-server`, `@nuxt/schema`
  and `@nuxt/vite-builder`: fixed only in Nuxt 4.7, outside the pre-registered Nuxt 3 target. Their subjects are the dev server,
  route rules that set headers or redirects, and server islands; the port uses none of them in production. Kept as an exception.
- 15. First hosted runs, on the branch (GitHub ubuntu, Docker rig, Chrome 159.0.8154.58): API proof run 50381013667, 40 of 40,
  noise floor 0 of 40, the eight unanswered requests unanswered on both sides; web proof run 50381008581, 42 of 42 with the
  structure, replica, console and no-JavaScript checks, noise floor 0 px in all 42. The change of entry 9 (`pages.08`) is
  confirmed there: `invalid-feed` passes the console check at both sizes.
- 16. Dependabot opened #732 and #734 on the port (`@nuxt/schema` and `@nuxt/vite-builder` to 4.7.1, which moves `nuxt` to 4.7.1);
  both were closed. `npm audit` on the lockfile after entry 14, advisory by advisory: GHSA-vjh5-4x84-xrqp (route rules skipped
  for case variants of a path; the port has no `routeRules`), GHSA-f3x9-2chm-73c8 (an encoded slash in the path; same, route
  rules), GHSA-hf59-9xwc-2g4p and GHSA-xfq5-w38q-pc2x (server islands; the port has none), GHSA-jjm6-p2m9-9w4x (`navigateTo`
  with a `javascript:` URL; the port navigates only to fixed paths), GHSA-mjrq-cffv-q4qc and GHSA-648h-gw55-m2g7 (the dev server;
  the proofs run the production build), GHSA-96x6-fvhx-49hg (the message and data of an unhandled error thrown while rendering
  on the server reach the error page; the port's pages throw none on the proof's data, and the error page shows a fixed text for a
  404). Every one is fixed only in Nuxt 4 (no 3.x release after 3.21.11): the pre-registered target is Nuxt 3, so these stay as
  exceptions; moving the port to Nuxt 4 is a new target, not a patch. The original stays pinned.
- 17. Ledger runs from `main` at `15811e08` (the merge of #724): web 50412098524, 42 of 42, noise 0 px; API 50412103013,
  40 of 40, noise 0 of 40; both attested. The pre-registered pass criteria are met by the runs that count.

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

- 14: an exception for one pinned target version, written in the proof README.
- 15, 17: results, not rules.
- 16: exceptions for the pinned target version, listed in the proof README.
- 12: a mistake of my local loop (a stale server), not of the pair.
