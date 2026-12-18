# API proof: Gatsby to Next.js, every address of the lumen blog

First line until a hosted run on `main` exists: **no result yet.**

The lumen blog starter (Gatsby 5.14.6, `e112818`) against its Next.js static export, asked every one of the 103 addresses the
original answers (`packs/gatsby-to-nextjs/examples/lumen/urls.json`): status, `Content-Type` and the body (HTML reduced to its
facts by `page-facts.mjs`, the feed and the sitemaps whole minus the three build-to-build differences the pre-registration
declares, images by hash). Both sides are plain folders served by one static host, [rig/serve.mjs](rig/serve.mjs), so a
difference comes from the files. What is compared and why: `packs/gatsby-to-nextjs/proof/PREREG.md`.

This folder holds only the rig. The address list, the config, the normaliser and the port are the web proof's
(`packs/gatsby-to-nextjs/examples/lumen/`), so both proofs judge the same port.

## Reproduce it

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-gatsby-to-nextjs out
```

Needs Node 22, git, curl, Docker (the port's image) and outside access to GitHub and npm (the pinned original and its packages).

## Licences

lumen is MIT; it is fetched at its pin and never committed. This folder is MIT.
