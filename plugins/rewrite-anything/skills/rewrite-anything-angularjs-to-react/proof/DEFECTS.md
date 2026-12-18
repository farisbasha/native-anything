# Planted defects

**No run cited.** The table below comes from a local run (see "How it ran"), which nobody else can open. It is kept as it was;
a hosted re-run of the same defects goes in its own section (#651).

Each defect went into a fresh copy of the React port, one at a time; the copy was built, the states it touches were captured with
the proof's own flow steps, and the result was judged against the AngularJS original captured twice. "Caught" = at least one of the
proof's checks fails the state (structure, default pixel or strict pixel at the noise floor); the three verdicts of every row are in
[results/mutants.tsv](results/mutants.tsv). Runner: [examples/conduit/mutants.sh](../examples/conduit/mutants.sh).

A control row comes first: the port unchanged, built and judged the same way. It passes all three checks, so a "caught" below is
the defect, not the build.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| text-changed | "Global Feed" reads "Global Feeds" | src/pages/Home.tsx | text differs on `home` | caught | |
| element-missing | "Read more..." removed from each preview | src/components/ArticlePreview.tsx | element missing on `home` | caught | |
| outline-class-swapped | heart button `btn-outline-secondary` instead of `btn-outline-primary` | src/components/Buttons.tsx | colour differs on `home` | caught | |
| nbsp-dropped | the no-break space before "New Article" removed | src/components/Header.tsx | label moves next to the icon on `home-signed-in` | caught | |
| hidden-node-removed | the hidden error list removed instead of hidden with `ng-hide` | src/components/ListErrors.tsx | none expected: nothing on screen changes | missed | The node is hidden in the original, so the screenshot is the same and the element tree lists only what is shown. No check can see a hidden node. |
| enter-adds-no-tag | Enter in the tag field adds no tag | src/pages/Editor.tsx | no tag pills on `editor-filled` | caught | |
| page-offset-wrong | page 2 asks for offset 20 instead of 10 | src/api.ts | another list on `home-page-2` | caught | |
| errors-not-shown | the API's 422 not shown under the sign-in form | src/pages/Auth.tsx | error list missing on `login-invalid` | caught | |
| errors-reordered | the API's errors in reverse order | src/components/ListErrors.tsx | lines swapped on `register-invalid` | caught | |
| favorite-no-redirect | heart tapped signed out stays on the home page | src/components/Buttons.tsx | home instead of sign-up on `favorite-signed-out` | caught | |
| feed-without-token | the token header forgotten | src/api.ts | feed 401, visitor signed out on `home-signed-in` | caught | |
| otherwise-missing | the `*` route (`otherwise('/')`) removed | src/App.tsx | an error page on `unknown-route` | missed | The flow's unknown address has one segment, and the profile route `/:at` takes every one-segment address and redirects to `/` when it does not start with `@`, so the defect changes nothing there. A two-segment unknown address would show it; the pre-registered flow has none. |
| comment-box-kept | the comment box keeps the posted text | src/pages/Article.tsx | text left in the box on `article-signed-in-comment` | caught | |
| own-profile-missed | own profile shows Follow instead of Edit Profile Settings | src/pages/Profile.tsx | button differs on `profile-favorites-signed-in` | caught | |

12 of 14 caught; 8 of the 12 are behaviour that a plain page load does not show. `comment-box-kept` was caught by the pixel checks
only (structure passed, see `check.09`).

How it ran: `RWA=dist/src/cli.js mutants.sh <workdir> desktop-1280`, 17 December 2026, macOS (Apple silicon), Chrome 159.0.8154.60,
node 22, desktop viewport only, reference = the original captured twice in the first local run.

## Hosted re-run (19 December 2026)

The same 14 defects and the control, run by the hosted workflow "Web seeded defects (hosted)", run 50384328197 on `main` at
`834a431a` (ubuntu runner, Chrome of the image, desktop 1280, the original captured twice in the same run). The control passes all
three checks.

| Id | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|
| text-changed | fail | fail | fail | caught | |
| element-missing | fail | fail | fail | caught | |
| outline-class-swapped | fail | fail | fail | caught | |
| nbsp-dropped | fail | fail | fail | caught | |
| hidden-node-removed | pass | pass | pass | missed | As in the local run: the node is hidden in the original, so nothing on screen changes. |
| enter-adds-no-tag | fail | fail | fail | caught | |
| page-offset-wrong | fail | fail | fail | caught | |
| errors-not-shown | fail | fail | fail | caught | |
| errors-reordered | fail | fail | fail | caught | |
| favorite-no-redirect | fail | fail | fail | caught | |
| feed-without-token | fail | fail | fail | caught | |
| otherwise-missing | pass | pass | pass | missed | As in the local run: the flow's unknown address has one segment, which the profile route `/:at` takes. |
| comment-box-kept | pass | fail | fail | caught | |
| own-profile-missed | fail | fail | fail | caught | |

**12 of 14 caught** on the hosted runner, every row the same as in the local run above; no row is an error.
`comment-box-kept` is again caught by the pixel checks only.
