# Proof

One application so far: the AngularJS RealWorld app (Conduit), pre-registered in
[examples/conduit/PREREG.md](../examples/conduit/PREREG.md) before the port was written. The pack's status comes from the proof
ledger (`rwa ledger show angularjs-to-react`), written only by the hosted run on `main`; nothing on this page is that run.

## First complete local run (kept as it is)

macOS, Chrome 159.0.8154.60, node 22, React 19.3.1, React Router 7.18.8, Vite 6.4.6. The whole port was written first and then
compared once, as the pre-registration requires. [results/first-local-run.txt](results/first-local-run.txt) is the summary of that
run and [results/first-local-run.proof-report.v0.json](results/first-local-run.proof-report.v0.json) its report.

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 18 of 18 | 18 of 18 |
| worst pixel difference | 0 px | 0 px |
| noise floor (original against itself) | 0 px | 0 px |

36 of 36, with nothing fixed after the run. The only source change after it writes the same strings differently: three no-break spaces
and three em dashes that had been typed as characters are now written as ` ` and `—` escapes. The values, and so the build
output, are the same.

Why nothing needed fixing: the port was written from the DOM the built original renders in all 18 states (a dump of every text node,
comment and class), not only from the templates. Those rows are in
[mappings/what-the-check-sees.md](../mappings/what-the-check-sees.md). A port written from the templates alone would meet them as
failures.

## Hosted preview (pull request, not the ledger)

GitHub-hosted ubuntu, run 49987463604, judge and port at commit 9507834f (pull request #348): **36 of 36 pass**, the original's noise
floor measured 0 px in all 36 results, no waiver. Same stack as the local run (React 19.3.1, React Router 7.18.8, Vite 6.4.6,
TypeScript 5.8.3). A preview never writes the ledger; the entry comes from the run on `main`.

## Seeded defects

[examples/conduit/mutants.sh](../examples/conduit/mutants.sh): each defect goes into a fresh copy of the port, which is built and
captured with the proof's own flow steps for the states it touches, at desktop size, then judged three ways against the original
captured twice. [results/mutants.tsv](results/mutants.tsv) is the run.

| Defect | Kind | States | Structure | Default pixel | Strict pixel |
|---|---|---|---|---|---|
| control: the port unchanged | none | home, editor-filled, login-invalid | pass | pass | pass |
| a word changed ("Global Feeds") | look | home | caught | caught | caught |
| "Read more..." removed | look | home | caught | caught | caught |
| heart button `btn-outline-secondary` instead of `-primary` | look | home | caught | caught | caught |
| `&nbsp;` before "New Article" turned into nothing | look | home-signed-in | caught | caught | caught |
| hidden error list removed instead of hidden with `ng-hide` | look | login | missed | missed | missed |
| Enter no longer adds a tag (`ng-keyup`) | behaviour | editor-filled | caught | caught | caught |
| page 2 asks for the wrong offset | behaviour | home-page-2 | caught | caught | caught |
| the API's 422 not shown under the sign-in form | behaviour | login-invalid | caught | caught | caught |
| the API's errors in reverse order | behaviour | register-invalid | caught | caught | caught |
| heart tapped signed out: no move to the sign-up page | behaviour | favorite-signed-out | caught | caught | caught |
| the token header forgotten (feed 401, signed out) | behaviour | home-signed-in | caught | caught | caught |
| `otherwise('/')` route removed | behaviour | unknown-route | missed | missed | missed |
| comment box not emptied after posting | behaviour | article-signed-in-comment | missed | caught | caught |
| own profile not recognised (Follow instead of Edit Profile Settings) | behaviour | profile-favorites-signed-in | caught | caught | caught |

**12 of 14 defects caught by the proof's judge** (local run, and the same on the hosted re-run 50384328197) (a state fails when any check fails it). The control passes all three, so a "caught"
is the defect and not the build. Eight of the twelve are behaviour: they change nothing on a plain page load and show only because
the flow types, submits, presses Enter or clicks.

The two misses:

- **Hidden node removed.** `ng-show` keeps the node in the DOM and hides it; the defect drops it. Nothing on screen changes, and the
  element tree only lists what is shown, so no check can see it. A port that removes hidden nodes is not caught by this proof.
- **`otherwise('/')` removed.** The flow's unknown address, `/#/no-such-page`, is one segment, and in this port the profile route
  (`/:at`, see `routing.11`) takes any one-segment address and redirects to `/` when it does not start with `@`. So the defect changes
  nothing at that address, and the state passes for the wrong reason. An unknown address of two segments or more would show React
  Router's error page; the flow, fixed by the pre-registration, has none. Next application: add such an address to the flow.

Also measured: **the structure check did not see a textarea's value** (the comment box kept its text); both pixel checks did.

## Not covered

From the pre-registration: scrolling, hover and focus styles, animations, deleting an article or a comment, following, the favourite
toggle when signed in, updating settings, sign-out, the real API, other browsers. Learned while proving it:

- a hidden node removed instead of hidden (no check can see it);
- an unknown address of two segments or more (the flow has only a one-segment one, which the profile route catches);
- the seeded defects ran at desktop size only;
- saving settings or an article, and following, were not submitted in any state.
