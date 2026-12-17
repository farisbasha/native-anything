# AngularJS to React: pre-registration

Written 17 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports)
to choose the states and to check that each one is reached; nothing was ported.

Why this pair: AngularJS (1.x) has been out of support since January 2022 and is still behind many production front ends. Its
building blocks are not those of Angular 2+: controllers with `$scope` or `controllerAs`, `.component()` with `bindings`,
directives, `$http` with interceptors, `$q`, `ui-router` states with `resolve`, templates in a `$templateCache`, two-way
`ng-model`, `ng-show`/`ng-class`, a digest instead of renders.

## Application

- [gothinkster/angularjs-realworld-example-app](https://github.com/gothinkster/angularjs-realworld-example-app), pinned at
  `08755ca543e13cb26bc7086d0596ad58567a6f78`. MIT (licence file read, copyright 2022 Thinkster). AngularJS with ES2015 classes,
  `.component()`, `angular-ui-router` 0.4 (abstract parent state with a `resolve`, child states, `$urlRouterProvider.otherwise`),
  `$http` with an auth interceptor, a `show-authed` attribute directive, `marked` for article bodies, built by gulp 3 with
  browserify, babelify, ng-annotate and uglify. 65 files, about 2,100 lines of JavaScript and templates.
- It reads the same Conduit API as the other Conduit proofs, so the offline mock and its fixtures are reused. Found by name (the
  RealWorld project lists it); it is the only application that was considered for this first proof of the pack, and the first and
  only one built.
- **Two lines of the checkout are replaced, nothing else** ([build-original.sh](build-original.sh)): the API address in
  `app.constants.js` points at the offline mock, and the stylesheet link `//demo.productionready.io/main.css` points at a copy
  served next to `index.html`. That host answers 404 (checked today); [assets/main.css](assets/main.css) is the file as the web
  archive kept it while it answered 200 (snapshots of 20 April 2022 and 31 December 2024 are byte-identical, sha256
  `173e454a…95cf45`). Bootstrap 4.0.0-alpha.2 (MIT, notice kept in the file) plus the Conduit theme of Thinkster (MIT).
- **The application's own build** (`gulp build`) is used. gulp 3 does not start on node 12 or later, so the gulp task runs on
  node 10.24.1 (fetched from nodejs.org, sha256 checked); the dependencies are installed by node 22's npm with install scripts
  off.
- **Dependency versions.** The repository has no lockfile and asks for `angular ^1.5.0-rc.2`. A lockfile resolved today is
  committed as [package-lock.original.json](package-lock.original.json), with one change: `angular` 1.5.11 instead of the newest
  match, 1.8.3. Tried first with 1.8.3: the signed-in article page threw `TypeError: Cannot read properties of undefined (reading
  'author')` three times and drew the article actions and every comment empty, and addresses became `#!/...`. AngularJS 1.6
  stopped assigning component bindings before the controller's constructor runs (`preAssignBindingsEnabled` off), and two
  components of this app (`comment`, `article-actions`) read them there. 1.5.11 is inside the app's own range and is the line it was written for.
  This is also the first rule of the pack (below).

| Part of AngularJS | Here |
|---|---|
| `.component()` with `bindings` (`=`, `&`), `ng-transclude` | 11 components |
| ui-router 0.4 | abstract `app` state with `resolve`, child states, `ui-sref`, `ui-sref-active`, `$state.go`, `otherwise` |
| `$http`, interceptor, `$q` | token header, 401 handler, deferreds in the services |
| directive, `$scope.$watch` | `show-authed` (attribute directive, `link` function, `$watch` on the user); the header watches the user too |
| forms | `ng-model`, `ng-submit`, `ng-disabled` on a fieldset, `ng-keyup` with `$event.keyCode` |
| filters | the built-in `date` filter in templates |
| `$rootScope` | page title on `$stateChangeSuccess` |
| **Not exercised** | one-way `<` bindings, `ng-if`, `$scope`-style controllers (`ng-controller`), custom filters, `ngRoute`, `$compile`, `$timeout`, a modal (Conduit has none: the jquery-to-react proof covers one) |

## States (phone 384 x 762 and desktop 1280 x 900)

[flow.json](flow.json), 18 states, 36 results. Every state starts from a fresh page load and an empty `localStorage`; signed-in
states sign in through the form first. The port keeps the hash addresses of the original (`/#/login`, `/#/article/:slug`,
`/#/@:username`), because the `start` and `goto` addresses of the flow are the original's.

| State | Reached by | Behaviour it checks |
|---|---|---|
| home | page load | global feed from `resolve` + component, tags, signed-out banner |
| home-tag | tap on a popular tag | tag tab added, tag feed fetched |
| home-page-2 | tap on page link 2 | page 2 fetched (offset 10, a different list), link 2 active |
| unknown-route | load of `/#/no-such-page` | `otherwise('/')` lands on the home page |
| article | deep link | markdown body, tags, comments, signed-out comment prompt |
| profile, profile-favorites | deep links | child states; the favourites tab gets its own list |
| favorite-signed-out | heart on the first preview, signed out | the button sends the visitor to the sign-up page |
| login, register | page load | the two faces of one auth component |
| login-invalid | form filled with a wrong password and submitted | the API's 422: the error list, typed values kept |
| register-invalid | only the email typed, submitted | one error line per blank field, in the API's order |
| home-signed-in | sign-in form | the Your Feed tab (its own list, sent with the token), signed-in navigation |
| profile-favorites-signed-in | sign in, own name in the navigation, favourites tab | own profile: settings button instead of Follow |
| settings-filled | sign in, Settings, bio and password typed | form prefilled from the user, then edited |
| editor-filled | sign in, New Article, three fields typed, two tags typed and added with Enter | `ng-keyup` on Enter adds a tag pill and empties the field |
| editor-invalid | sign in, New Article, title typed, Publish | the API's errors for the blank fields, the title kept |
| article-signed-in-comment | sign in, article, comment typed and posted | own article actions (Edit, Delete); the new comment on top, the box emptied |

The flow's clock is the default (2 March 2026); the token is in `localStorage`, so no cookie expires.

Noise: the original against its second capture, macOS and Chrome 159, both viewports: **0 px in all 36**, no console error in any
state. The hosted run measures its own floor on ubuntu. `build-original.sh` was also run on linux-x64 (node:22 container): it
builds, with AngularJS 1.5.11 in the bundle. Its `main.js` has the same size as the macOS build and another hash: gulp registers the
templates in the order the file system lists them, the code is the same.

## What counts

A state passes only if **all** of these pass, with no waiver, no ignore rule and no hand-typed tolerance:

1. structure, default same-browser tolerances (the stricter default of #274);
2. replica, pixel budget = the noise floor of the original (0 px if it stays clean);
3. console (`pageChecks.console`): no uncaught exception and no console error that the original does not have;
4. a state that is not captured fails (#281).

The proof is the hosted run on `main`. The application passes with 36 of 36; otherwise it is recorded as failed.

Rules for the port: written from this pack's files, the application's source and the DOM the built original renders (read in all 18
states while preparing this file). The whole port is written before anything is compared, although the pack tells a user to check unit
by unit (`per-unit.05`): that way the **first** complete local run, all 36 results, measures what the rules alone achieve. Its numbers are
kept as they are, before any fix. Every place where the pack was wrong or silent is logged in the port log; a fix
after the first run is allowed and logged with what it fixed. No change to a comparator, a tolerance, the flow, the mock or this
state list after the port starts; if one turns out to be necessary it is reported here as a deviation with its reason.

At least ten seeded defects, each run through the same judge, with a caught and missed table, including behaviour defects that only
a scripted flow can reveal: Enter no longer adding a tag, a wrong page offset, the 422 errors not shown, the favourite button not
sending a signed-out visitor away, the feed fetched without the token.

Not measured: scrolling, hover and focus styles, animations, deleting an article or a comment, following, the favourite toggle
when signed in, updating settings, sign-out, the real API, other browsers.

## Amendments

### 17 December 2026: the same registration under the template's section names

`rwa pack done` (#326) was merged after this file was registered (#329) and reads named sections ("Application" with a "Licence:"
line, "What will be compared", "Pass criteria", "Not compared"). Nothing above is changed, and the sections below add or drop no
state, criterion or exclusion: they repeat the registered ones under those names. Written after the first local run; its result
(36 of 36) is not used to choose anything here.

## Application

- Repository: https://github.com/gothinkster/angularjs-realworld-example-app
- Commit: 08755ca543e13cb26bc7086d0596ad58567a6f78
- Licence: MIT, `LICENSE` at that commit (copyright 2022 Thinkster)
- What it is: the AngularJS (1.x) implementation of the RealWorld "Conduit" application, listed by the RealWorld project
- Size: 65 files, 7 routes (home, article, profile with 2 child states, sign-in, sign-up, settings, editor), 18 states compared
- Candidates: none other; it was the only application considered for this first proof (see "Application" above)

## What will be compared

| Id | State | How it is reached | Why it matters |
|---|---|---|---|
| home | home | page load | global feed, tags, signed-out banner |
| home-tag | home-tag | tap on a popular tag | tag tab added, tag feed fetched |
| home-page-2 | home-page-2 | tap on page link 2 | page 2 fetched (offset 10), link 2 active |
| unknown-route | unknown-route | load of `/#/no-such-page` | `otherwise('/')` lands on the home page |
| article | article | deep link | markdown body, tags, comments, signed-out comment prompt |
| profile | profile | deep link | child state of the profile |
| profile-favorites | profile-favorites | deep link | second child state, its own list |
| favorite-signed-out | favorite-signed-out | heart on the first preview, signed out | the button sends the visitor to sign-up |
| login | login | page load | auth component, sign-in face |
| register | register | page load | auth component, sign-up face |
| login-invalid | login-invalid | form filled with a wrong password, submitted | the API's 422: error list, typed values kept |
| register-invalid | register-invalid | only the e-mail typed, submitted | one error line per blank field, in the API order |
| home-signed-in | home-signed-in | sign-in form | Your Feed (its own list, sent with the token), signed-in navigation |
| profile-favorites-signed-in | profile-favorites-signed-in | sign in, own name in the navigation, favourites tab | own profile: settings button instead of Follow |
| settings-filled | settings-filled | sign in, Settings, bio and password typed | form prefilled from the user, then edited |
| editor-filled | editor-filled | sign in, New Article, three fields typed, two tags typed and added with Enter | `ng-keyup` Enter adds a tag pill and empties the field |
| editor-invalid | editor-invalid | sign in, New Article, title typed, Publish | the API's errors for blank fields, title kept |
| article-signed-in-comment | article-signed-in-comment | sign in, article, comment typed and posted | own article actions; new comment on top, box emptied |

## Pass criteria

- Every state at both viewports (36 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor (0 px if clean) and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not captured
  fails.
- At least ten seeded defects, behaviour ones included, each caught or missed with a reason.
- The proof that counts is the hosted run on `main`.

## Not compared

Scrolling, hover and focus styles, animations, deleting an article or a comment, following, the favourite toggle when signed in,
updating settings, sign-out, the real API, other browsers.
