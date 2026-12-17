# Planted defects: react-vite-to-nextjs (Conduit, Vite React to Next.js)

16 defects, each planted alone in a fresh copy of the port, built like the port, captured with the proof's own `rwa web capture`
and judged against the original captured twice: **structure** (the element tree), **pixel** with the default thresholds (`--tolerant`), and
**strict pixel** (budget = the noise floor of the original). "Caught" = at least one check fails a state. The list was committed before the
first run and no defect, threshold or tolerance was changed after a result. A control row comes first: the port unchanged, built and judged
the same way, passes all three checks, so a "caught" is the defect and not the build.

| Id | Defect | Where | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|---|---|
| control-unmodified | the port as it is | (none) | pass | pass | pass | clean | |
| text-changed | the feed tab reads "Global Feeds" | src/components/FeedToggler/FeedToggler.jsx | fail | fail | fail | caught |  |
| element-missing | "Read more..." missing from every article preview | src/components/ArticlesPreview/ArticlesPreview.jsx | fail | fail | fail | caught |  |
| block-shifted | the article column pushed 40 px down | src/views/Home.jsx | fail | fail | fail | caught |  |
| colour-slightly-off | brand green #33aa44 written as #2ea043 | src/styles.css | fail | fail | fail | caught |  |
| whitespace-lost | no space between a link, `or` and a link in the comment form | src/components/CommentEditor/CommentEditor.jsx | pass | fail | fail | caught |  |
| text-node-split-counter | the favourites counter `( 3 )` written as one text node, not three | src/components/FavButton/FavButton.jsx | pass | pass | pass | missed | equivalent: the words, boxes and pixels are the same, so there is nothing on the page to see (the same row of the earlier table in proof/README.md). |
| aria-current-dropped | the current link loses aria-current="page" | src/components/NavLink/NavLink.jsx | fail | pass | pass | caught |  |
| hash-redirect-dropped | the redirect of `/#/article/x` removed from the layout | src/app/layout.jsx | fail | fail | fail | caught |  |
| active-class-dropped | the "active" class of the current link forgotten | src/components/NavItem/NavItem.jsx | fail | fail | fail | caught |  |
| banner-weight-lost | banner heading in weight 400 instead of 700 | src/styles.css | fail | fail | fail | caught |  |
| banner-text-left | banner paragraph aligned left, not centred | src/styles.css | fail | fail | fail | caught |  |
| sidebar-margin-doubled | popular-tags sidebar margin-left 20 px instead of 10 px | src/styles.css | fail | fail | fail | caught |  |
| tag-pill-padding-narrow | `.tag-pill` horizontal padding 0.3em instead of 0.6em | src/styles.css | pass | pass | pass | missed | equivalent: the later `.tag-default` rule (`padding: 0.35rem 0.75rem`, same specificity) overrides the padding of `.tag-pill`, so the planted value never applies; 0 differing pixels in every state. A planting mistake of the defect list, kept as written. |
| description-truncated | article description cut at 40 characters | src/components/ArticlesPreview/ArticlesPreview.jsx | fail | fail | fail | caught |  |
| popular-tags-heading-missing | the "Popular Tags" heading removed | src/components/PopularTags/PopularTags.jsx | fail | fail | fail | caught |  |
| tag-click-ignored | tapping a popular tag does nothing | src/components/PopularTags/TagButton.jsx | fail | fail | fail | caught |  |

**14 of 16 caught.**

The first hosted attempt of this run was cancelled before it produced a table (the structural verdicts were cut by a pipe, see the angular-to-react DEFECTS.md); the fixes were to the runner only. The `home-tag` state was added to the flow of this script before any run.

How it ran: [web-mutants.yml run 50118305787](https://github.com/farisbasha/rewrite-anything/actions/runs/50118305787) on a GitHub-hosted ubuntu runner (Chrome of the image, node 22), desktop viewport 1280 only, states home, home-tag (tap a popular tag) and article, `packs/react-vite-to-nextjs/examples/conduit/mutants.sh` with the seven added defects of `scripts/web-proof/extra-mutants/react-vite-to-nextjs-conduit.sh` (18 December 2026). The nine older rows are the same defects as the table in README.md, re-run in this run.
