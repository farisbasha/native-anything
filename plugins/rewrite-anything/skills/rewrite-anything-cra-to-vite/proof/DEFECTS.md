# Planted defects

Each defect was fixed in [PREREG.md](PREREG.md) before the port was written. Each went into a fresh copy of the final port, one at
a time; the copy was built the way `build-port.sh` builds the port (`tsc --noEmit && vite build`, the API address in the build
environment, the offline badge substitution), the states it touches were captured on both viewports with the proof's own flow
steps (console recorded), then judged four ways against the original captured twice: structure, default pixel, strict pixel at the
noise floor, and the console check. "Caught" = at least one of the proof's checks fails a state, or the port does not build (the
hosted judge builds it, so every state would fail). All verdicts: [results/mutants-hosted.tsv](results/mutants-hosted.tsv).
Runner: [examples/koa-react-notes/mutants.sh](../examples/koa-react-notes/mutants.sh).

A control row comes first: the port unchanged, built and judged the same way over the 17 states the defects touch. It passes all
four checks, so a "caught" below is the defect, not the build.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| api-env-not-in-build | the code reads `VITE_API_URL`, the build sets only `REACT_APP_API_URL` | build environment | every API state | error | Published as caught; rescored as error (18 Dec, see below): the sign-in fails, so the states after it were not captured. |
| api-env-old-prefix | `import.meta.env.REACT_APP_API_URL` with no `envPrefix` | port/src/common/axios.ts | every API state | error | Published as caught; rescored as error (18 Dec, see below): the sign-in fails, so the states after it were not captured. |
| process-env-shim | `define: { "process.env": {} }` and `process.env.REACT_APP_API_URL` left in the code | port/vite.config.mts, port/src/common/axios.ts | every API state | error | Published as caught; rescored as error (18 Dec, see below): the sign-in fails, so the states after it were not captured. |
| reset-url-old-prefix | the forgot form reads `import.meta.env.REACT_APP_URL` | port/src/components/user/forms/ForgotForm.tsx | none on screen (pre-registered) | missed | The address only goes into the request body (`url`), which the mock does not echo and no check reads. As expected in the pre-registration. |
| public-url-left | `%PUBLIC_URL%` left in `index.html` | port/index.html | none on screen (pre-registered) | error | Published as caught; rescored as error (18 Dec, see below): the capture server stopped on the malformed address. Caught for a reason that is not the page: Vite leaves `%PUBLIC_URL%/favicon.ico` as it is, and the capture's static server stops with `URIError: URI malformed` on that address, so the states are not captured and fail. A real host answers 400 and the page looks the same. Counted as caught because the proof fails it; reported as a capture-server bug. |
| relative-base | `base: "./"` | port/vite.config.mts | every nested address | caught | |
| camelcase-locals-missing | no `css.modules.localsConvention` | port/vite.config.mts | home (Signup button), not-found | caught | |
| viewport-meta-dropped | `index.html` without the viewport `<meta>` | port/index.html | every phone state | caught | |
| tilde-imports-dropped | the three `~sanitize.css` imports removed from `app.scss` | port/src/assets/css/app.scss | every state | missed | Bootstrap 4's reboot, imported right after, sets the same base rules for everything these three pages show (box sizing, margins, form fonts), so no state changes. |
| global-css-after-modules | `app.scss` imported after the components (and their CSS Modules) | port/src/App.tsx | the signed-out nav | caught | |
| public-fonts-missing | `public/fonts` not carried over | port/public/fonts | every state | caught | |
| alias-missing | the `@` alias left out of `vite.config` | port/vite.config.mts | caught (build) | missed | The build passes: Vite 8 resolves `@/...` from the `paths` of `tsconfig.paths.json` that `tsconfig.json` extends (with the `extends` removed too, the build stops: "failed to resolve import @/components/..."). The Sass `~@/` entry stays needed. Rule `build.03` corrected. |
| type-error | a type error in a used file | port/src/common/truncate.ts | caught (build) | error | Published as caught; rescored as error (18 Dec, see below): the build failed, so no page was captured. `tsc --noEmit` stops `npm run build` (rule `build.07`); without it Vite would ship the file. |
| template-title | the Vite template's `<title>` | port/index.html | none on screen (pre-registered) | missed | The document title is not drawn; no check reads it. As expected. |
| strict-mode-added | `<React.StrictMode>` around the application | port/src/index.tsx | none on screen (pre-registered) | missed | React 16's production build ignores StrictMode (its double rendering and warnings are development only). As expected. |

**5 of 10 judged defects caught, 5 errors** (re-run 19 December 2026: **4 of 10**, see the last section; rescored 18 December 2026; first published as 10 of 15 caught, 9 by the checks on screen and 1 by the build), the control passes all four checks. Of the five misses, three were
pre-registered as invisible (a request body, the document title, StrictMode in production); two were expected to be caught and
were not: sanitize.css is masked by Bootstrap's reboot, and Vite 8 resolves tsconfig `paths` without the alias. One catch
(`public-url-left`) comes from the capture server failing on a malformed address, not from what a visitor would see.

The three API defects make the sign-in fail, so the flow steps after it find nothing to click: those states are not captured, and
a state that is not captured fails the proof (`error` in the table); the console check fails them too (the network errors).

How it ran: hosted workflow "Web mutants" (GitHub ubuntu runner, Chrome of the image), run 50225469244, 18 December 2026, on the
port as committed at `fd15aa7e` plus the runner fix (branch `cra-vite/port`). Both viewports. The first hosted run (50221305767)
stopped at its fourth row (port log, entry 20); its three rows matched.

## Rescored under the not-loaded rule (18 December 2026, judge-change PR)

The table above is kept as it was published. Since this rescoring, a planted defect whose page did not load (a state not captured),
or whose build failed, scores **error**: neither caught nor missed, and left out of the judged count. Only a failing comparison on a
loaded page counts as caught. Read from the hosted run's `results.tsv` (run 50225469244; the same cells in 50221305767):

- `api-env-not-in-build`: checks error, error, error, fail; was caught, now **error**: the sign-in fails, so the states after it were not captured
- `api-env-old-prefix`: checks error, error, error, fail; was caught, now **error**: the same
- `process-env-shim`: checks error, error, error, fail; was caught, now **error**: the same
- `public-url-left`: checks error, error, error, fail; was caught, now **error**: the capture server stopped on the malformed address (see above)
- `type-error`: checks build failed; was caught, now **error**: the build failed, so no page was captured

**5 of 10 judged defects caught**, with 5 errors. The other ten rows are unchanged. The three API defects may still differ on the
states captured before the sign-in, but the run recorded only "error" for each whole check, so no catch can be claimed from it.

## Re-run after the capture-server fix (19 December 2026)

The capture's static server now answers 400 to a path that is not valid percent-encoding instead of stopping (#614, #665). The
whole defect set ran again on `main` after that fix: hosted workflow "Web seeded defects (hosted)", run 50371037777 (ubuntu runner,
Chrome of the image, desktop), scored under the not-loaded rule of #650. The rows above are kept as they were. Two rows differ
from run 50225469244:

| Id | Checks (structure, pixel, strict pixel, console) | Result | Why missed |
|---|---|---|---|
| public-url-left | pass, pass, pass, pass (was error, error, error, fail) | missed | As pre-registered ("none on screen"): Vite leaves `%PUBLIC_URL%/favicon.ico` in `index.html`, a real host answers 400 for it and the page looks the same. The earlier "caught" came from the capture server crashing. |
| relative-base | error, error, error, pass (was fail, fail, fail, pass) | error | With `base: "./"` the nested addresses ask for `<address>/assets/...`, get the page itself back and draw nothing: a blank page, which the not-loaded rule (#650) reports as not captured. A visitor does see a blank page there: a real defect. The rule is refined in #696 (a port page that does not render while the clean control rendered the same states counts as caught), and this row is re-scored in a new run after it. |

The other 14 rows have the same verdicts as run 50225469244. The set now reads **4 of 10 judged defects caught**
(camelcase-locals-missing, viewport-meta-dropped, global-css-after-modules, public-fonts-missing), 6 missed, 5 errors (the three
API defects, relative-base, type-error); the control passes all four checks.

## Re-run under the refined not-loaded rule (19 December 2026)

The whole set ran again on `main` at `15391819`, after #696 (a port page that does not render while the clean control rendered the
same states counts as caught; runners print `blank` for it): hosted workflow "Web seeded defects (hosted)", run 50400053056
(ubuntu runner, Chrome of the image, desktop). The control passes all four checks on all 17 states. Every row, as this run
scored it (structure, pixel, strict pixel, console):

| Id | Checks | Result | Why missed |
|---|---|---|---|
| api-env-not-in-build | error, error, error, fail | error | The sign-in fails, so the states after it were not captured (a capture failure, not a blank page): nothing judged. |
| api-env-old-prefix | error, error, error, fail | error | The same. |
| process-env-shim | error, error, error, fail | error | The same. |
| reset-url-old-prefix | pass, pass, pass, pass | missed | As before: the address only goes into the request body, which the mock does not echo and no check reads. |
| public-url-left | pass, pass, pass, pass | missed | As pre-registered: a real host answers 400 for the literal address and the page looks the same. |
| relative-base | pass, pass, pass, pass | missed | Expected on every nested address. Three hosted runs, three outcomes: caught (50225469244), error (50371037777, blank pages), and here every state passes, so the nested pages rendered. Not explained yet; the defect's effect on this capture is not stable, and no rule or threshold was changed for it. |
| camelcase-locals-missing | fail, fail, fail, pass | caught | |
| viewport-meta-dropped | fail, fail, fail, pass | caught | |
| tilde-imports-dropped | pass, pass, pass, pass | missed | As before: sanitize.css is masked by Bootstrap's reboot. |
| global-css-after-modules | fail, fail, fail, pass | caught | |
| public-fonts-missing | fail, fail, fail, pass | caught | |
| alias-missing | pass, pass, pass, pass | missed | As before: Vite 8 resolves tsconfig `paths` without the alias. |
| type-error | build failed | error | The build failed, so no page was captured. |
| template-title | pass, pass, pass, pass | missed | As pre-registered: the document title is not compared. |
| strict-mode-added | pass, pass, pass, pass | missed | As pre-registered: React 16's production build ignores StrictMode. |

**4 of 11 judged defects caught**, 7 missed, 4 errors. No row printed `blank`: the refined rule had nothing to count here.

## Re-run after the viewport-verdict fix (19 December 2026)

The section above recorded `relative-base` as passing every check. The cause was found in a verbose run (50413918076): with
`base: "./"` every `/user/*` page asks for `/user/assets/*.js`, gets the page back instead of the script and draws nothing (0
elements on login, signup, forgot and reset), while the original draws them. The runner printed `blank` for each viewport (#696),
but its own "worst over viewports" step had no `blank` case and turned `blank, blank` into `pass`. Fixed in #746 (shared
`worst`: fail > error > blank > pass). The whole set ran again on `main` at `21dd3db5`: hosted workflow "Web seeded defects
(hosted)", run 50423255327 (ubuntu runner, Chrome of the image, desktop). The control passes all four checks on all 17 states.

| Id | Checks (structure, pixel, strict pixel, console) | Result | Why missed |
|---|---|---|---|
| api-env-not-in-build | error, error, error, fail | error | The sign-in fails, so the states after it were not captured: nothing judged. |
| api-env-old-prefix | error, error, error, fail | error | The same. |
| process-env-shim | error, error, error, fail | error | The same. |
| reset-url-old-prefix | pass, pass, pass, pass | missed | The address only goes into the request body, which the mock does not echo and no check reads. |
| public-url-left | pass, pass, pass, pass | missed | As pre-registered: a real host answers 400 for the literal address and the page looks the same. |
| relative-base | blank, blank, blank, pass | caught | (the page did not render: the nested pages are blank in the port, drawn in the original; the control rendered them) |
| camelcase-locals-missing | fail, fail, fail, pass | caught | |
| viewport-meta-dropped | fail, fail, fail, pass | caught | |
| tilde-imports-dropped | pass, pass, pass, pass | missed | sanitize.css is masked by Bootstrap's reboot. |
| global-css-after-modules | fail, fail, fail, pass | caught | |
| public-fonts-missing | fail, fail, fail, pass | caught | |
| alias-missing | pass, pass, pass, pass | missed | Vite 8 resolves tsconfig `paths` without the alias. |
| type-error | build failed | error | The build failed, so no page was captured. |
| template-title | pass, pass, pass, pass | missed | As pre-registered: the document title is not compared. |
| strict-mode-added | pass, pass, pass, pass | missed | As pre-registered: React 16's production build ignores StrictMode. |

**5 of 11 judged defects caught**, 6 missed, 4 errors.
