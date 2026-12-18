# Proof

One application, the Theme Unit Test site: WordPress 7.2.0 (PHP 8.3, Apache, MariaDB 11.8), the Twenty Twenty-One 2.9 theme and the
Theme Unit Test content at `b47acf9`, moved to a Next.js 16 application (App Router, `next start`) that keeps the content in its own
files. The proof is pre-registered in [examples/theme-unit-test/PREREG.md](../examples/theme-unit-test/PREREG.md); the port is in
[examples/theme-unit-test/port](../examples/theme-unit-test/port) (GPL-2.0-or-later, like the original, see its README).

- Original: built by [site.sh](../examples/theme-unit-test/site.sh) from pinned images and files
  ([pins.env](../examples/theme-unit-test/pins.env)), with five recorded setup changes (PREREG.md, Setup).
- Port: the content exported once by [wp-export.php](../snippets/wp-export.php), then built and served without WordPress.
- Web proof: 27 states at two viewports (phone 384 x 762 at 2.8125x, desktop 1280 x 900), structure and pixels, budget = the noise
  of the original against itself.
- API proof: [examples/api-wordpress-to-nextjs](../../../examples/api-wordpress-to-nextjs), all 1,272 addresses the original answers
  (pages, redirects, feeds, sitemaps, media), status, `Location`, `Content-Type` and the body (feeds and sitemaps byte for byte).

Status: the ledger decides (`rwa ledger show wordpress-to-nextjs`). Verified needs both proofs on `main`.

## Result

The proofs on `main` (ledger entries, judge `8b2698e`, port `b8a9185`):

| Proof | Run | Result |
|---|---|---|
| Web | [50104815537](https://github.com/farisbasha/rewrite-anything/actions/runs/50104815537) | 54 of 54, both comparators, noise floor measured (Chrome 158.0.8127.88) |
| API | [50104822674](https://github.com/farisbasha/rewrite-anything/actions/runs/50104822674) | 1,272 of 1,272, no finding, noise floor 0 |

The committed report in [results](results/proof-report.v0.json) is the web run's report.

Branch runs before them (not ledger entries):

| Proof | Run | Result |
|---|---|---|
| Web, first complete run | [50054963761](https://github.com/farisbasha/rewrite-anything/actions/runs/50054963761) | 43 of 54 |
| Web, after the fixes of PORT-LOG entries 17 and 18 | [50065988011](https://github.com/farisbasha/rewrite-anything/actions/runs/50065988011) | 54 of 54 |
| API, first hosted run | [50065994264](https://github.com/farisbasha/rewrite-anything/actions/runs/50065994264) | 1,272 of 1,272, no finding, noise floor 0 |

Planted defects: [DEFECTS.md](../examples/theme-unit-test/DEFECTS.md).

## Known difference (API ledger run 50352047504, 18 Dec 2026: 0 of 1,272, fail)

Under the response-header comparison of #502 the API proof fails on headers only. The Next.js App Router adds
`Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch` to every page (issue
[#638](https://github.com/farisbasha/rewrite-anything/issues/638)) and its own `Cache-Control` (`s-maxage=31536000` for a
prerendered page, `max-age=0, public` for a static file), where WordPress sends `Vary: Accept-Encoding`, no `Cache-Control` on
most pages and `Expires` in the past with `no-cache, must-revalidate, max-age=0` on others. The framework sets these after the
application and does not let `next.config` headers override them for pages, so the port cannot match them idiomatically; the
pack is `experimental` until that difference is handled as a framework difference. The committed report stays the web proof's
(another surface); the API run's report is the ledger entry.

## Not covered

- One site and one classic theme. Block themes (`theme.json` templates, the Site Editor) and other classic themes are not ported here.
- Plugins: none is active on this site. A real site's plugins (forms, SEO, shop) each need their own port.
- Comments are read-only: comments are closed on the original; posting a comment and moderation are not ported.
- Forms that send something (the password form of a protected post is shown, its submit is not ported).
- Writing content after the move: the content is exported once; there is no editor.
- What PREREG.md lists under "Not compared": WordPress's own application addresses, links with a version or oEmbed query string,
  anything after the first paint, other browsers, performance.
