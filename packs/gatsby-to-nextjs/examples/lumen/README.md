# Example: Gatsby to Next.js (lumen)

The lumen blog starter (Gatsby 5.14.6, MIT, `alxshelepenok/lumen` at `e112818`, its last Gatsby commit) moved to Next.js 16 as a
static export, checked page by page in the same browser (web proof) and address by address (API proof,
`examples/api-gatsby-to-nextjs/`). Pack: [packs/gatsby-to-nextjs](../..). Pre-registration:
[proof/PREREG.md](../../proof/PREREG.md). The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md).

Status: the ledger decides (`rwa ledger show gatsby-to-nextjs`). The numbers of each run are in
[proof/README.md](../../proof/README.md).

## What is compared

The 16 states of `flow.json` on a phone (Galaxy A22 5G profile) and a desktop (1280 x 900), each by structure, pixels (budget =
the original's noise floor) and console: the index and its second page, client-side navigation by the pagination, a title and a
tag, posts with and without tags, the two pages with remark images, the tag and category lists and pages, the 404 page, and the
theme switch with its choice kept across a full page load. The API proof asks both sides the 103 addresses of `urls.json`
(pages with and without their trailing slash, the feed, the sitemaps, the manifest, the icons, every resized image), compared on
status, Content-Type and the facts of each body (`page-facts.mjs`).

## How the port was made

- `port/scripts/build-content.mjs` replaces Gatsby's data layer and build-time plugins: it reads the markdown in path order,
  renders it with the same remark 13 pipeline and the same plugin behaviour (`scripts/markdown.mjs`), writes the route table of
  `createPages`, the avatar's image data, the manifest and icons, the RSS feed (`rss` 1.2.2) and the sitemap (`sitemap` 7.1.2), and
  every resized image at Gatsby's address with sharp 0.32.6 (`scripts/images.mjs`).
- `port/src/app/[...path]/page.tsx` renders every route of that table with the original's templates (`src/templates/templates.tsx`);
  the components and SCSS are the original's, with `gatsby` `Link` replaced by a wrapper (trailing slash, active class).
- `gatsby-ssr` and `gatsby-browser` become the root layout (head elements, theme script, Gatsby's wrappers and route announcer)
  and client effects on the path (image loading, the remark image fade).
- The content folder is the original's, taken from the pin by `build-port.sh`; nothing Gatsby built is read.

What each first run found and the fix: [proof/PORT-LOG.md](../../proof/PORT-LOG.md).

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/gatsby-to-nextjs/examples/lumen/gate.sh /tmp/lumen-work          # web proof
scripts/api-proof/run.sh examples/api-gatsby-to-nextjs out                                       # API proof (Docker)
RWA=$PWD/dist/src/cli.js packs/gatsby-to-nextjs/examples/lumen/mutants.sh /tmp/lumen-mutants    # the ten web defects
node scripts/api-proof/mutants.mjs examples/api-gatsby-to-nextjs                                 # the twelve API defects
```

Build on Linux: sharp writes other image bytes on macOS (pack rule images.03), and the dates are formatted in the build's time
zone (the hosted runners use UTC).
