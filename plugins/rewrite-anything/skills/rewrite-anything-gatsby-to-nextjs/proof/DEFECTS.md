# Planted defects

Written in the pre-registration before the port (PREREG.md, "Planted defects"): 12 API defects and 10 web defects.

## API (every address)

Hosted run [50213493950](https://github.com/farisbasha/rewrite-anything/actions/runs/50213493950) ("API seeded defects (hosted)", branch
`gatsby/port-main`, `rwa prove api --no-probes --noise-runs 0`), table `examples/api-gatsby-to-nextjs/rig/mutants.json`, result
`examples/api-gatsby-to-nextjs/results/mutants.json`. The unmodified port first: no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| a-feed-order | feed items oldest first | `scripts/build-content.mjs` | `/rss.xml` | caught | |
| a-feed-link-slash | feed item links with a trailing slash | `scripts/build-content.mjs` | `/rss.xml` | caught | |
| a-sitemap-no-tags | `/tags/` missing from the sitemap | `scripts/build-content.mjs` | `/sitemap-0.xml` | caught | |
| a-sitemap-no-slash | sitemap addresses without the slash | `scripts/build-content.mjs` | `/sitemap-0.xml` | caught | |
| a-page-path | second index page at `/page/2` | `scripts/build-content.mjs` | `/page/1` 404, links, sitemap | caught | |
| a-tag-path | tag pages at the URL-encoded tag | `scripts/build-content.mjs` | 24 tag addresses 404, sitemap | caught | |
| a-no-description | a post without its meta description | `src/templates/templates.tsx` | post facts (10) | caught | |
| a-no-target | contact links without `target="_blank"` | `src/components/sidebar-contacts/` | every page with the sidebar (45) | caught | |
| a-image-relative | social image meta without the site address | `src/templates/templates.tsx` | post facts (10) | caught | |
| a-srcset-width | the 1440 width missing from markdown images | `scripts/images.mjs` | image addresses 404, facts (23) | caught | |
| a-manifest | manifest `short_name` changed | `scripts/build-content.mjs` | `/manifest.webmanifest` | caught | |
| a-drafts | drafts not filtered out | `scripts/build-content.mjs` | none (no draft in the content) | missed | The sample has no draft post (every post has `draft: false`), so nothing changes. Expected miss, written in the pre-registration. |

11 of 12 caught, the one miss expected and explained.

## Web (pages)

`examples/lumen/mutants.sh` holds the ten web defects of the pre-registration (w-per-page, w-date-format, w-no-tags, w-prev-enabled,
w-avatar-square, w-theme-not-kept, w-default-404, w-image-plain, w-tags-by-count, w-hydration). **They have not been run**: the lane
was wound down (owner, 18 Dec) before a hosted run of "Web seeded defects", and a run is only meaningful once the open finding in
`proof/README.md` (the original's own variation on the index page) is settled, because a home-page state that already fails would
mark every home-page defect caught for the wrong reason. No result is claimed for them.

How it ran: hosted ubuntu-latest runner, Docker, 18 Dec 2026 (API). Web: not run.
