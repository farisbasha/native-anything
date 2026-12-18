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

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.03: from entry 2
- pre-port.06: from entry 3
- server.03: from entry 3
- pre-port.04: from entry 4
- per-unit.02: from entry 5

## Not turned into rules

- None yet.
