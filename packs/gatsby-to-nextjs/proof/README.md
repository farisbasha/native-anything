# Proof

One application, the lumen blog starter (Gatsby 5.14.6) at `e112818`, moved to Next.js 16 as a static export. The proof is
pre-registered in [PREREG.md](PREREG.md): the pages by the web proof ([examples/lumen](../examples/lumen)), every address of the
site (pages, feed, sitemaps, manifest, icons, images) by the API proof
([examples/api-gatsby-to-nextjs](../../../examples/api-gatsby-to-nextjs)).

Status: experimental. The ledger decides (`rwa ledger show gatsby-to-nextjs`); verified needs both proofs on `main`.

## Result

No port yet: this is the pre-registration.

## Not covered

- MDX: the sample's content is remark markdown. A second application with MDX content is the next candidate.
- Pages without JavaScript (`pageChecks.withoutJavaScript`): the theme switch is drawn only after hydration; the build-time HTML is
  checked by the API proof instead.
- Dark mode from the system setting, scrolling, hover, focus, animations, lazy images after scrolling.
- Code highlighting and responsive iframes (configured, but no content uses them); tag and category pages beyond one page.
- Gatsby's own files (page-data, JavaScript chunks, `_gatsby/`, `~partytown/`), the gtag and Sentry requests.
- Other browsers, performance, build time, the development server.
