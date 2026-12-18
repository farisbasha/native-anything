# Planted defects

A proof that cannot fail proves nothing. Plant small, realistic bugs in a copy of the port, one at a time, run the
proof on each and write down what it found. Card: `harness/contrib/pack/4-prove.md`. The Result cell holds exactly `caught` or `missed`
(put counts and finding text below the table); a missed defect needs a reason in "Why missed". Keep every row, the missed ones too.

The twenty defects were fixed in [PREREG.md](PREREG.md) before the port, each with the state or request group expected to show
it. Each went into a fresh copy of the finished port, one at a time. Pages: [examples/hackernews/mutants.sh](../examples/hackernews/mutants.sh)
builds the copy like `build-port.sh` (Docker), captures the states the defect touches at both viewports with the proof's own
`capture.sh` (twice each, console recorded, no-JavaScript pages where `web-proof.json` asks) and judges them with the proof's own
`compare.sh` against the original captured once in the same job. Server routes: `scripts/api-proof/mutants.mjs` with
[rig/mutants.json](../../../examples/api-nuxt2-to-nuxt3/rig/mutants.json), `rwa prove api --no-probes --noise-runs 0` per defect.
"Caught" = at least one check fails a result of the expected state or request group. Control rows come first in both runs: the
port unchanged passes every state the page defects touch (12 states, 24 results), and the unmodified API run has no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| ssr-data-skipped | the feed page loads its data only in the browser (`server: false`) | `pages/[feed]/[[page]].vue` | news (without JavaScript) | caught | |
| validate-dropped | the feed page's `validate` always passes | `pages/[feed]/[[page]].vue` | invalid-feed | caught | |
| index-redirect-dropped | the index page no longer redirects | `pages/index.vue` | root-redirect, logo-home | caught | |
| page-offset-fixed | the feed route slices from `(page - 1) * 10` | `server/utils/hn.js` | news, show-empty, feeds | caught | |
| out-of-range-kept | a page past the last one is not replaced | `pages/[feed]/[[page]].vue` | news-out-of-range | caught | |
| host-keeps-www | the `host` helper keeps a leading `www.` | `utils/filters.js` | news | caught | |
| timeago-singular | `timeAgo` no longer adds the plural `s` | `utils/filters.js` | news | caught | |
| toggle-dead | the comment's toggle does not flip its state | `components/Comment.vue` | item-collapse | caught | |
| deleted-comment-shown | the comment loses `v-if="comment && comment.user"` | `components/Comment.vue` | item | caught | |
| job-meta-shown | the item row loses its `type !== 'job'` checks | `components/Item.vue` | jobs | caught | |
| active-class-nuxt2 | the header style for the active link names only `.nuxt-link-active` | `layouts/default.vue` | news | caught | |
| feed-watch-dropped | a feed change in the browser does not load the new feed | `pages/[feed]/[[page]].vue` | newest | caught | |
| comments-one-level | the comment no longer renders its children | `components/Comment.vue` | item | caught | |
| user-client-only | `routeRules` render `/user/**` in the browser only | `nuxt.config.ts` | user (without JavaScript) | caught | |
| lazy-nav-awaited | client navigation to an item waits for its data instead of showing the optimistic item | `stores/hn.js` | none (pre-registered as a miss) | missed | The capture waits until the page settles; the optimistic item and its spinner exist only for the moment the data is on the way, and both ends look the same. As expected in the pre-registration. |
| title-template-dropped | `titleTemplate` is dropped | `nuxt.config.ts` | none (pre-registered as a miss) | missed | The document title is not drawn in the page and no check reads the head. As expected in the pre-registration. |
| cache-header-swr | the API answers `s-maxage=10` | `server/middleware/1.hn.js` | headers | caught | |
| user-field-renamed | the user route returns `created` instead of `created_time` | `server/utils/hn.js` | users | caught | |
| errors-answered | the API answers its errors with h3's error body | `server/middleware/1.hn.js` | no-answer | caught | |
| methods-get-only | the API answers only `GET`; other methods fall through to the page renderer | `server/middleware/1.hn.js` | methods | caught | |

**18 of 20 caught**, and both misses are the two the pre-registration expected to miss. `page-offset-fixed` was planted in both
runs and caught by both (pages: `news`, `show-empty` at both sizes; API: 22 findings, first `GET /api/hn/ask` items differ).
The API rows' first findings: `cache-header-swr` 32 findings (`cache-control` "s-maxage=10" against "s-maxage=100"),
`user-field-renamed` 12 (field `created_time` omitted), `errors-answered` 8 (the original gave no response, the port answered),
`methods-get-only` 42 (`DELETE`, `HEAD`, `PATCH`, `POST` give 404 in the port).

The page runner records which results failed, not which of the four checks failed them; the failing results of every row are in
[results/mutants-web.tsv](results/mutants-web.tsv). Every caught page defect failed its expected states at both viewports (each copy is
captured on those states only).

How it ran: pages, "Web seeded defects (hosted)" run 50386481753 (GitHub ubuntu, Docker, Chrome of the runner), 19 December 2026,
on the port at branch commit `ab68a639`; server routes, "API seeded defects (hosted)" run 50383628676, the same day, on the same commit. Result tables: [results/mutants-web.tsv](results/mutants-web.tsv),
[examples/api-nuxt2-to-nuxt3/results/mutants.json](../../../examples/api-nuxt2-to-nuxt3/results/mutants.json).
