# Planted defects

The 18 defects of [PREREG.md](PREREG.md) ("Pass criteria"), written before the port, each planted alone in a fresh copy of the
Angular port, built like the port, captured with the proof's own flow steps for the states it touches, and judged against the
original captured twice: **structure**, **pixel** with the default thresholds and **strict pixel** (budget = the noise floor of the
original, 0 px). "Caught" = at least one of the three fails a state. The three verdicts of every row are in
[results/mutants.tsv](results/mutants.tsv). Runner: [examples/conduit/mutants.sh](../examples/conduit/mutants.sh).

A control row comes first: the port unchanged, built and judged the same way (states home, editor-filled, login-invalid). It passes
all three checks, so a "caught" below is the defect, not the build.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| text-changed | "Global Feed" reads "Global Feeds" | src/app/pages/home.html | text differs on `home` | caught | |
| element-missing | "Read more..." removed from each preview | src/app/components/article-preview.html | element missing on `home` | caught | |
| outline-class-swapped | heart button `btn-outline-secondary` instead of `btn-outline-primary` | src/app/components/favorite-btn.html | colour differs on `home` | caught | |
| whitespace-removed | the favourite button compiled with `preserveWhitespaces: false`: the space between the heart and `<ng-transclude>` is gone (checked in the compiled template: no text node between them) | src/app/components/buttons.ts | the count moves on `home` | missed | The projected `<span class="ng-scope">` starts with the parent template's own newline and indentation, which still render as one space in the same place. Whitespace lost in one template shows only where no other whitespace stands next to it. |
| nbsp-dropped | `&nbsp;` before "New Article" replaced by a plain space | src/app/layout/header.html | the label moves on `home-signed-in` | missed | After the icon's `<i>` there is no other whitespace to collapse with, so a space and a no-break space draw the same gap. The `angularjs-to-react` defect of the same name removed the character entirely, which is what shows. |
| errors-sorted | the error list iterated with `keyvalue` and its default compare function | src/app/components/list-errors.html | lines swapped on `register-invalid` | caught | |
| enter-adds-no-tag | `(keyup.space)` instead of `(keyup.enter)` on the tag field | src/app/pages/editor.html | no tag pills on `editor-filled` | caught | |
| page-offset-wrong | page 2 asks for offset 20 instead of 10 | src/app/components/article-list.ts | another list on `home-page-2` | caught | |
| errors-not-shown | the API's 422 not shown under the sign-in form | src/app/pages/auth.ts | error list missing on `login-invalid` | caught | |
| favorite-no-redirect | a heart tapped while signed out stays on the home page | src/app/components/buttons.ts | home instead of sign-up on `favorite-signed-out` | caught | |
| feed-without-token | `provideHttpClient()` without the interceptor | src/app/app.config.ts | feed 401, visitor signed out on `home-signed-in` | caught | |
| otherwise-missing | the `**` route removed | src/app/routes.ts | an empty page on `unknown-route-deep` | caught | |
| comment-box-kept | the comment box keeps the posted text | src/app/pages/article.ts | text left in the box on `article-signed-in-comment` | caught | |
| own-profile-missed | own profile shows Follow instead of Edit Profile Settings | src/app/pages/profile.ts | button differs on `profile-favorites-signed-in` | caught | |
| home-active-everywhere | the signed-out Home link's `routerLinkActive` without `exact` | src/app/layout/header.html | Home drawn active on `login` | caught | |
| plain-field-not-signal | the home page's tags and their loaded flag in plain fields set in the request callback | src/app/pages/home.ts | tags not drawn on `home` | caught | |
| hidden-node-removed | the hidden error list removed with `@if` instead of hidden with `ng-hide` | src/app/components/list-errors.html | none expected | missed | A hidden node draws nothing and the element tree lists only what is shown; no check can see it. Expected in PREREG. |
| resolver-to-fetch | the article fetched by the page after it is drawn instead of by the route's resolver | src/app/routes.ts, src/app/pages/article.ts, article.html | none expected | missed | The capture waits for the page to settle, and the settled page is the same; only the first frames differ. Expected in PREREG. |

**14 of 18 caught**; 8 of the 14 need a scripted step (tap, typing, Enter, sign-in); the other 6 show on a page load. Both expected misses were missed. Two looks
defects that were expected to be caught were missed, and each corrected a rule (`check.01`, `check.02`; PORT-LOG entries 15 and
16). `comment-box-kept` was caught by the pixel checks only (structure passed: `check.08`).

How it ran: hosted workflow `web-mutants.yml`, run 50215362640 on the final port (after PORT-LOG entry 18), 18 December 2026,
GitHub-hosted ubuntu runner and its Chrome, desktop viewport (`desktop-1280`) only, reference = the original built and captured
twice in the same job. The first port gave the same 19 rows (run 50213320435).
