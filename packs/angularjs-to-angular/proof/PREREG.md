# Pre-registration: angularjs-to-angular

Written 18 December 2026, **before any line of the port exists**. Nothing of the Angular port is written yet; the original, its build,
the offline API and the flow are the ones the `angularjs-to-react` proof already runs on hosted runners, so this proof starts from a
reference that others have built and captured.

Why this pair: AngularJS (1.x) has been out of support since January 2022 and still runs many enterprise front ends. Angular (2+) is
the path its own team pointed to, and despite the name it is a different framework: controllers with `$scope` or `controllerAs`
become standalone components, services and factories become injectables, filters become pipes, ui-router states become `Router`
routes with resolvers and guards, `$http` becomes `HttpClient` with interceptors, `ng-model` becomes `ngModel` or reactive forms, and
the digest becomes change detection driven by signals.

## Application

- Repository: https://github.com/gothinkster/angularjs-realworld-example-app
- Commit: 08755ca543e13cb26bc7086d0596ad58567a6f78
- Licence: MIT, `LICENSE` at that commit (copyright 2022 Thinkster)
- What it is and who uses it: the AngularJS (1.x) implementation of the RealWorld "Conduit" application, listed by the RealWorld
  project (458 stars and 405 forks on GitHub, read with the GitHub API on 18 December 2026); a blogging site with sign-in, feeds, tags,
  profiles, an article editor and comments.
- Size: 65 files, about 2,100 lines of JavaScript and templates; 7 routes (home, article, profile with 2 child states, sign-in,
  sign-up, settings, editor); 19 states compared at 2 viewports (38 results).
- Candidates you looked at and why you did not use them: none other. This original is already built, pinned and captured clean by
  the `angularjs-to-react` proof (same commit, same lockfile, same offline API), so the only new thing in this proof is the Angular
  port. A second AngularJS application, one that uses `ngRoute`, `ng-controller` with `$scope`, custom filters and `$timeout`, is the
  first candidate for a second application of this pack (card `pack.28`).

What the original uses (AngularJS 1.5.11, ES2015 classes, built by its own `gulp build`):

| Part of AngularJS | Here |
|---|---|
| `.component()` with `bindings` (`=`, `&`), `transclude` + `<ng-transclude>` | 11 components |
| controllers (`controllerAs: '$ctrl'`) instantiated by ui-router with resolved values injected | home, article, profile, profile articles, auth, settings, editor |
| services (`.service()`, ES2015 classes) | `User`, `JWT`, `Profile`, `Articles`, `Comments`, `Tags` |
| ui-router 0.4 | abstract `app` state with a `resolve`, child states, `/@:username` (a parameter inside a segment), `ui-sref`, `ui-sref-active`, `$state.go`, `otherwise('/')`, page titles on `$stateChangeSuccess` |
| `$http`, interceptor, `$q` | token header, 401 handler (page reload), deferreds in the services |
| directive, `$scope.$watch`, `$scope.$emit` / `$broadcast` | `show-authed` (attribute directive, `link`, `$watch` on the user); the header watches the user; pagination emits `setPageTo`, the home page broadcasts `setListTo` |
| forms | `ng-model`, `ng-submit`, `ng-disabled` on a fieldset, `ng-keyup` with `$event.keyCode` |
| filters | the built-in `date` (`longDate`, `yyyy`) and `lowercase` |
| `$sce` | `trustAsHtml` on the markdown body (`marked`) |
| **Not exercised** | one-way `<` bindings, `ng-if`, `ng-controller` with `$scope`, custom filters, factories, `ngRoute`, `$compile`, `$timeout`, `$interval`, a modal |

How the original is built and served (the files of `examples/conduit/` are copies of the `angularjs-to-react` rig, unchanged except
the comment line of the mock and one state added to the flow, below):

- `build-original.sh` clones the pinned commit and runs the application's own `gulp build` (gulp 3 on node 10.24.1, fetched from
  nodejs.org and checked against its sha256; dependencies from the committed `package-lock.original.json`, installed with install
  scripts off). `angular` is 1.5.11 in that lockfile, inside the app's own range `^1.5.0-rc.2`: 1.6+ no longer pre-assigns component
  bindings and two of the app's components read them in their constructors (the reason is written in the script).
- Two lines of the checkout are replaced, nothing else: the API address points at the offline mock, and the dead stylesheet host
  (`//demo.productionready.io/main.css`, 404) points at the web archive's copy in `assets/main.css` (sha256 checked by the script).
- `mock-api/server.mjs`: the offline Conduit API, deterministic, with the RealWorld API's 422 answers for a wrong password and blank
  fields, a different list per page, the feed and every write only with the token.

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), `rwa web capture` and `rwa web compare` through the hosted workflow `web-proof.yml`.
- Setup: the original and the port are built as static folders and captured in the Chrome of the GitHub-hosted ubuntu runner, the
  same browser for both sides, at the two viewports of the other Conduit proofs: `galaxy-a22-5g` (phone, 384 x 762, touch) and
  `desktop-1280` (1280 x 900), light mode. Frozen clock at the default (2 March 2026) and seeded random numbers; the token is kept
  in `localStorage`, so no cookie expires. Every state starts from a fresh page load and an empty `localStorage`; signed-in states
  sign in through the form first. The port keeps the hash addresses of the original (`/#/login`, `/#/@plumrx`), because the
  `start` and `goto` addresses of the flow are the original's.
- Target: Angular 22 (the newest major on npm on 18 December 2026), standalone components, signals for the state a template reads,
  the Angular `Router` with hash addresses, `HttpClient` with a functional interceptor, template-driven forms (`ngModel`, the closest
  match to `ng-model`), built by the Angular CLI's application builder. The port is written from the original's source; the
  `angularjs-to-react` port is read only for what it learned about the original's rendered DOM (its `what-the-check-sees.md`).
- Noise: the hosted run measures the original against its second capture in the same job. For reference, the `angularjs-to-react`
  pre-registration measured 0 px in all 36 results of the same original on macOS, and its hosted ledger run on ubuntu passed.

## What will be compared

[examples/conduit/flow.json](../examples/conduit/flow.json): 19 states, 38 results. The first 18 are the states of the
`angularjs-to-react` flow, unchanged; `unknown-route-deep` is added because a one-segment unknown address is also taken by the
profile route's matcher, so only an address of several segments shows whether the catch-all route was ported (it was missed in the
`angularjs-to-react` defects for exactly that reason).

| Id | State | How it is reached | Why it matters |
|---|---|---|---|
| home | home | page load | global feed from the list component, tags, signed-out banner (`show-authed`) |
| home-tag | home-tag | tap on a popular tag | `$broadcast('setListTo')`: tag tab added, tag feed fetched |
| home-page-2 | home-page-2 | tap on page link 2 | `$emit('setPageTo')`: page 2 fetched (offset 10), link 2 active |
| unknown-route | unknown-route | load of `/#/no-such-page` | `otherwise('/')` lands on the home page |
| unknown-route-deep | unknown-route-deep | load of `/#/no/such/page` | the catch-all route on its own, with no other route that could take the address |
| article | article | deep link | `resolve` of the article, markdown body (`$sce`), tags, comments, signed-out comment prompt |
| profile | profile | deep link | `/@:username`, abstract state with a `resolve`, its first child state |
| profile-favorites | profile-favorites | deep link | the second child state, its own list |
| favorite-signed-out | favorite-signed-out | heart on the first preview, signed out | the button sends the visitor to the sign-up page (`$state.go`) |
| login | login | page load | auth controller, sign-in face, `ensureAuthIs(false)` resolve |
| register | register | page load | the same controller, sign-up face |
| login-invalid | login-invalid | form filled with a wrong password and submitted | the API's 422: the error list, typed values kept |
| register-invalid | register-invalid | only the e-mail typed, submitted | one error line per blank field, in the API's order (`ng-repeat` over an object) |
| home-signed-in | home-signed-in | sign-in form | the interceptor's token header, the Your Feed tab, signed-in navigation |
| profile-favorites-signed-in | profile-favorites-signed-in | sign in, own name in the navigation, favourites tab | own profile: settings button instead of Follow |
| settings-filled | settings-filled | sign in, Settings, bio and password typed | `ensureAuthIs(true)`, form prefilled from the user, then edited |
| editor-filled | editor-filled | sign in, New Article, three fields typed, two tags typed and added with Enter | `ng-keyup` on Enter adds a tag pill and empties the field |
| editor-invalid | editor-invalid | sign in, New Article, title typed, Publish | the API's errors for the blank fields, the title kept |
| article-signed-in-comment | article-signed-in-comment | sign in, article, comment typed and posted | own article actions (Edit, Delete); the new comment on top, the box emptied |

## Pass criteria

A state passes only if **all** of these pass, with no waiver, no ignore rule and no hand-typed tolerance:

1. structure, at the default same-browser tolerances;
2. replica, pixel budget = the noise floor of the original measured in the same run (0 px if it stays clean);
3. console (`pageChecks.console`): no uncaught exception and no console error that the original does not have;
4. a state that is not captured fails.

- Every state at both viewports (38 results) passes; otherwise the application is recorded as failed, with the failing states named.
- The proof that counts is the hosted run of `web-proof.yml` from `main` after the port is merged; it writes the ledger entry.
- The whole port is written before anything is compared, so the **first** complete run measures what the rules alone achieve. Its
  numbers are kept as they are. A fix after it is allowed, logged in `proof/PORT-LOG.md` with the finding it fixed. No change to a
  comparator, a tolerance, the flow, the mock or this state list after the port starts; a necessary one is reported under
  "Amendments" with its reason.
- Planted defects, written now and run after the port is final, one at a time in a copy of the port, through the same judge
  (`web-mutants.yml`, structure, default pixel and strict pixel), with an unchanged copy of the port as the control. Each row is
  reported as caught or missed with the reason; a missed row stays in the table. At least these 18:

| Id | Defect | State | Expected |
|---|---|---|---|
| text-changed | "Global Feed" reads "Global Feeds" | home | caught: text differs |
| element-missing | "Read more..." removed from each preview | home | caught: element missing |
| outline-class-swapped | the heart button gets `btn-outline-secondary` instead of `btn-outline-primary` | home | caught: colour differs |
| whitespace-removed | one component compiled without the template's whitespace (`preserveWhitespaces` off), the space between the heart icon and the count lost | home | caught: the count moves |
| nbsp-dropped | the no-break space before "New Article" replaced by a plain space | home-signed-in | caught: the label moves to the icon |
| errors-sorted | the error list iterated with `keyvalue` and its default compare function (keys sorted) instead of the API's order | register-invalid | caught: lines swapped |
| enter-adds-no-tag | Enter in the tag field adds no tag | editor-filled | caught: no tag pills |
| page-offset-wrong | page 2 asks for offset 20 instead of 10 | home-page-2 | caught: another list |
| errors-not-shown | the API's 422 not shown under the sign-in form | login-invalid | caught: error list missing |
| favorite-no-redirect | a heart tapped while signed out stays on the home page | favorite-signed-out | caught: home instead of sign-up |
| feed-without-token | the interceptor not registered with `HttpClient` | home-signed-in | caught: the feed answers 401, the visitor is signed out |
| otherwise-missing | the catch-all route removed | unknown-route-deep | caught: an empty page instead of home |
| comment-box-kept | the comment box keeps the posted text | article-signed-in-comment | caught by the pixel checks (the structure check does not read a textarea's value) |
| own-profile-missed | own profile shows Follow instead of Edit Profile Settings | profile-favorites-signed-in | caught: button differs |
| home-active-everywhere | the Home link's `routerLinkActive` without exact matching, so it is active on every page | login | caught: the Home link is drawn active |
| plain-field-not-signal | the tags of the home page kept in a plain field set in the request callback instead of a signal; without the digest nothing draws them | home | caught: "Loading tags..." stays |
| hidden-node-removed | the hidden error list removed with `@if` instead of hidden with the `ng-hide` class | login | missed expected: nothing on screen changes |
| resolver-to-fetch | the article fetched after the page is drawn instead of by a route resolver | article | missed expected: the settled screen is the same; only the first frames differ |

## Not compared

Scrolling, hover and focus styles, animations, the screens between a navigation and its settled page (the digest's and the
router's timing), deleting an article or a comment, following, the favourite toggle when signed in, saving settings, publishing a
valid article, sign-out, the 401 reload of the interceptor, the real API, other browsers, server rendering (the port is a browser
application like the original), Angular versions other than 22.

## Amendments

### 18 December 2026: the React port was read beyond its DOM notes

"Setup" says the `angularjs-to-react` port is read only for what it learned about the original's rendered DOM. Its source files
were read too (`Buttons.tsx`, `ArticleActions.tsx`, `ListErrors.tsx`, `ArticleList.tsx`, `Link.tsx`, `format.ts`), and the
Angular port's `forms.ts` follows `format.ts` (the e-mail check of angular.js 1.5.11, `ng-trim`, the marked renderer). The
templates and components were ported from the original's files. No state, criterion, defect or exclusion changes. Written after the
first run; nothing in it was chosen from a result.
