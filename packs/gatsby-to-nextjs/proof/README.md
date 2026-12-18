# Proof

One application, the lumen blog starter (Gatsby 5.14.6) at `e112818`, moved to Next.js 16 as a static export. Pre-registered in
[PREREG.md](PREREG.md): the pages by the web proof ([examples/lumen](../examples/lumen)), every address of the site (pages, feed,
sitemaps, manifest, icons, images) by the API proof ([examples/api-gatsby-to-nextjs](../../../examples/api-gatsby-to-nextjs)).

Status: experimental until the ledger runs on `main` (`rwa ledger show gatsby-to-nextjs`); verified needs both proofs to pass there.

## Result

Hosted runs on the branch `gatsby/port-main` (not ledger entries):

| Proof | Run | Result |
|---|---|---|
| Web, after amendment 1 | [50221892759](https://github.com/farisbasha/rewrite-anything/actions/runs/50221892759) | **32 of 32**, both comparators and console, noise floor measured (0 px) |
| Web, before amendment 1 | [50212608377](https://github.com/farisbasha/rewrite-anything/actions/runs/50212608377) | 30 of 32: `home@desktop-1280`, `theme-dark@desktop-1280` failed (the original's tie, below) |
| API | [50212612107](https://github.com/farisbasha/rewrite-anything/actions/runs/50212612107) | 103 of 103, no finding, noise floor 0 of 103 |
| API planted defects | [50213493950](https://github.com/farisbasha/rewrite-anything/actions/runs/50213493950) | 11 of 12 caught, the miss expected ([DEFECTS.md](DEFECTS.md)) |

The committed web report is [results/proof-report.v0.json](results/proof-report.v0.json) (run 50221892759); the API report is
in `examples/api-gatsby-to-nextjs/results/`. Local runs before them: web 16 of 16 on each viewport, API 103 of 103
([PORT-LOG.md](PORT-LOG.md), entry 12).

## The original ordered two same-date posts differently from build to build (settled by amendment 1)

"Exploring the Depths of Innovation" and "The Quantum Leap in Digital Architecture" have the same `date`. Gatsby's
`sort: { frontmatter: { date: DESC } }` leaves their order to the order in which `gatsby-source-filesystem` created the nodes, which
depends on when its parallel file reads finish. Measured on hosted runners (throwaway branch `gatsby/ties`, run
[50218075958](https://github.com/farisbasha/rewrite-anything/actions/runs/50218075958)), the order on `/` and in `rss.xml` for
clean builds of the pin from one install:

| Setting | Builds | Order (E = Exploring first, Q = Quantum first) | Sitemap `<loc>` sequences |
|---|---|---|---|
| default | 7 | E E E Q Q Q Q | 7 different |
| `GATSBY_CPU_COUNT=1` | 3 | Q Q E | 3 different |
| `UV_THREADPOOL_SIZE=1` | 5 | E E E E E | 1 |

Six clean builds on a 4-core Linux box all came out Exploring first, and so did the port's (it keeps file order). The judge of web
run 50212608377 built the original Quantum first, so `home` fails on desktop (the phone viewport does not show the fourth post) and
`theme-dark` with it. The API run 50212612107 happened to build Exploring first; with a Quantum-first build `/` and `/rss.xml` would have failed too.
The noise floor cannot see this: it captures one build twice.

Not done, on purpose: patching the original, excluding the two states, or changing the judge. Done: with one libuv thread the
original's reads finish in the order they start, so every build agrees. Pre-registration amendment 1 (#550, before any further
judged run) makes `build-original.sh` set `UV_THREADPOOL_SIZE=1`.

## Not covered

- MDX: the sample's content is remark markdown. A second application with MDX content is the next candidate.
- The order of posts with the same date in a default Gatsby build: the proof builds the original with one libuv thread (amendment 1).
- Dates in a visitor's time zone: the original formats dates again in the browser on hydration, the port fixes them at build
  time; the runners are UTC, so the proof cannot see a difference.
- The ten web planted defects: written (`examples/lumen/mutants.sh`) but not run (DEFECTS.md).
- Pages without JavaScript (`pageChecks.withoutJavaScript`): the theme switch is drawn only after hydration; the build-time HTML is
  checked by the API proof instead.
- Dark mode from the system setting, scrolling, hover, focus, animations, lazy images after scrolling.
- Code highlighting and responsive iframes (configured, but no content uses them); tag and category pages beyond one page.
- Gatsby's own files (page-data, JavaScript chunks, `_gatsby/`, `~partytown/`), the gtag and Sentry requests.
- Other browsers, performance, build time, the development server. Image bytes match only when the port is built on Linux.
