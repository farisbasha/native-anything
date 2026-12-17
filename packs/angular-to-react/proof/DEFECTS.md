# Planted defects: angular-to-react (Conduit, Angular 21 to React 19)

15 defects, each planted alone in a fresh copy of the port, built like the port, captured with the proof's own `rwa web capture`
and judged against the original captured twice: **structure** (the element tree), **pixel** with the default thresholds (`--tolerant`), and
**strict pixel** (budget = the noise floor of the original). "Caught" = at least one check fails a state. The list was committed before the
first run and no defect, threshold or tolerance was changed after a result. A control row comes first: the port unchanged, built and judged
the same way, passes all three checks, so a "caught" is the defect and not the build.

| Id | Defect | Where | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|---|---|
| control-unmodified | the port as it is | (none) | pass | pass | pass | clean | |
| text-changed | the feed tab reads "Global Feeds" | src/pages/Home.tsx | fail | fail | fail | caught |  |
| element-missing | "Read more..." missing from every article preview | src/components/ArticlePreview.tsx | fail | fail | fail | caught |  |
| block-shifted | the banner pushed 40 px down | src/pages/Home.tsx | fail | fail | fail | caught |  |
| colour-slightly-off | brand green #33aa44 written as #2ea043 | public/styles.css | fail | fail | fail | caught |  |
| whitespace-lost | one space lost around the favourite label (" Favorite Article ") | src/pages/Article.tsx | fail | fail | fail | caught |  |
| text-node-split-counter | the favourites counter written as three text nodes, not one | src/pages/Article.tsx | pass | pass | fail | caught |  |
| nbsp-dropped | the &nbsp; before the follow label dropped | src/components/FollowButton.tsx | fail | fail | fail | caught |  |
| active-class-dropped | the "active" class of the current tab forgotten | src/pages/Home.tsx | fail | fail | fail | caught |  |
| banner-weight-lost | banner heading in weight 400 instead of 700 | public/styles.css | pass | pass | pass | missed | equivalent: the banner heading of the signed-out home page holds only the logo image (`<h1 class="logo-font"><img ...></h1>`), no text, so its font weight draws nothing; all three checks pass with 0 differing pixels. |
| banner-text-left | banner paragraph aligned left, not centred | public/styles.css | fail | fail | fail | caught |  |
| sidebar-margin-doubled | popular-tags sidebar margin-left 20 px instead of 10 px | public/styles.css | fail | fail | fail | caught |  |
| tag-pill-padding-narrow | `.tag-pill` horizontal padding 0.3em instead of 0.6em | public/styles.css | pass | pass | pass | missed | equivalent: the later `.tag-default` rule (`padding: 0.35rem 0.75rem`, same specificity) overrides the padding of `.tag-pill`, so the planted value never applies; 0 differing pixels. A planting mistake of the defect list, kept as written. |
| description-truncated | article description cut at 40 characters | src/components/ArticlePreview.tsx | fail | fail | fail | caught |  |
| logo-alt-dropped | the logo image of the navigation loses its alt text | src/components/Header.tsx | fail | pass | pass | caught |  |
| tag-link-goes-home | a popular tag links to / instead of /tag/<name> | src/pages/Home.tsx | fail | fail | fail | caught |  |

**13 of 15 caught.**

Two earlier hosted runs of the same table are not counted: the first (run 50110955738) had every structural verdict as `error` because the compare output was piped and cut at 64 KB on Linux; the second (run 50116883164) had a failing control (the port was 8.2 dp off) because the mutant build skipped `scripts/fetch-assets.mjs`, which `npm run build` runs. Both were fixes of the runner (`scripts/web-proof/mutants-lib.sh`, the build line); no defect was changed. The `home-tag` state was added to the flow of this script before any run.

How it ran: [web-mutants.yml run 50118196611](https://github.com/farisbasha/rewrite-anything/actions/runs/50118196611) on a GitHub-hosted ubuntu runner (Chrome of the image, node 22), desktop viewport 1280 only, states home, home-tag (tap a popular tag) and article, `packs/angular-to-react/examples/conduit/mutants.sh` (18 December 2026). Reproduce: `RWA=dist/src/cli.js CHROME_BIN=... bash mutants.sh <workdir>`.
