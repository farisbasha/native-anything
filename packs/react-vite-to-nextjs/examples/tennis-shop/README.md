# Second application: online tennis shop (React 18 + Vite 5 to Next.js 16)

Port of [bartosiak/online-tennis-shop](https://github.com/bartosiak/online-tennis-shop) (MIT, pinned, no source edit) written with this
pack only, run with `next start` and compared with the original in one headless Chrome. States, criteria and rules were published
first: [PREREG.md](PREREG.md).

| File | What |
|---|---|
| `port/` | the Next.js application. Pages that show products fetch them on the server when they are requested |
| `build-original.sh`, `build-port.sh`, `start-port.sh` | build the two sides, start the port (docs/web-proofs.md) |
| `mock-api/server.mjs` | offline API, made-up products, drawn pictures |
| `flow.json` | 17 states, at a phone and a desktop viewport |
| `mutants.sh` | four seeded defects, judged like the proof |

## Result

| Run | Where | States | Pass | Console | Without JavaScript |
|---|---|---|---|---|---|
| first complete run, before any fix after the build error | Mac, macOS 26.3, Chrome 159, Node 22 | 17 x 2 viewports | **34 of 34**, all at 0 px | no message on either side | 12 states x 2, all pass |
| after the build fixes (workspace root, smaller archive) | same | 17 x 2 | 34 of 34, 0 px | none | 24 of 24 |
| hosted, `next start` on the runner, [run 49965594383](https://github.com/farisbasha/rewrite-anything/actions/runs/49965594383) (branch, before the `ShopName` rename) | GitHub runner ubuntu26, Chrome 158, Node 22.23, React 19.3.1, Next 16.5.2 | 17 x 2 | **34 of 34**, 0 px | none | 24 of 24 |
| **ledger run on `main`**, [run 49970122300](https://github.com/farisbasha/rewrite-anything/actions/runs/49970122300), attested, `app: tennis-shop` | GitHub runner ubuntu26, Chrome 159, Node 22.24, React 19.3.1, Next 16.5.2 | 17 x 2 | **34 of 34**, 0 px | none | 24 of 24 |
| ledger run on `main` after the port's dependency update (zod 4, uuid 11, resolvers 5), [run 50011671912](https://github.com/farisbasha/rewrite-anything/actions/runs/50011671912), judge and port at `c4b2ebf` | GitHub runner ubuntu26, Chrome 158, Node 22.23, React 19.3.1, Next 16.5.2 | 17 x 2 | **34 of 34**, 0 px | pass in every state | pass (all four comparators, verdict pass) |
| same code, run again so that the pack's newest ledger entry is the tennis shop (see the pull request), [run 50021401053](https://github.com/farisbasha/rewrite-anything/actions/runs/50021401053), judge and port at `2d30563` | GitHub runner ubuntu26, Chrome 159, Node 22.24, React 19.3.1, Next 16.5.2 | 17 x 2 | **34 of 34**, 0 px | pass in every state | pass (all four comparators, verdict pass) |
Reports: the first ledger run on `main` with its ledger metadata in [results/](results); the first local run and the hosted branch run in
[examples/api-react-vite-to-nextjs/tennis-shop/results/](../../../../examples/api-react-vite-to-nextjs/tennis-shop/results), outside the pack to keep it
small; the two later ledger runs are in the proof ledger, linked above. The first run is the first one where all four checks ran. Before it, `next build` failed once (CSS Modules, below): that is a build
error, not a run, and it is in the log. Each side was captured twice per viewport and the two captures agreed to the pixel.

## Seeded defects

Run with `mutants.sh`, desktop viewport, states home, order-details and not-found; each defect built, started with `next start`,
captured and judged like the proof. Raw rows: [mutants.tsv](mutants.tsv).

| Defect | Structure | Pixels | Console | Without JavaScript | Caught by |
|---|---|---|---|---|---|
| `loader-in-the-browser`: the home page's fetch moved into a browser effect | pass | pass | pass | **fail** | only the page without JavaScript |
| `hydration-mismatch`: hidden text that differs between server and browser | pass | pass | **fail** | pass | only the console (React error #418) |
| `element-rules-dropped`: the element rules from the CSS Modules not moved | **fail** | **fail** | pass | **fail** | three checks, on the form page |
| `built-in-not-found`: no `not-found.jsx` | **fail** | **fail** | pass | **fail** | three checks |

4 of 4 caught. The first two would pass a proof that compares only the settled page. One defect per new check, desktop only, on three states: a small set, not a catch rate.

## What the pack got wrong or did not say

Every place where the port needed something the pack did not give, in the order it came up. "Wrong" rows corrected a rule;
"silent" rows became new rules.

| Pack | Rule then | What happened | Rule now |
|---|---|---|---|
| silent | none | The frozen clock of the captures (2 March 2026) made the browser drop the one-hour sign-in cookie: both sides silently showed the sign-in page. Found while choosing the states, before the port | `check.09`, `now` in flow files |
| **wrong** | `styles.02`: CSS Modules work unchanged | `next build` failed: seven element rules (`label`, `input`, `textarea`, `button:disabled`) in five modules are "not pure". In Vite they are global and in one bundle on every page | `styles.02`: move them to a global file, after the global CSS |
| **wrong** | `routing.15`, `state.02`: a server page only fits data that may be frozen at build time | With `next start` a page that fetches with `cache: "no-store"` runs at every request; built here with the API switched off | both rules: server fetch at request time |
| silent | `routing.12` covers a guard that reads the session after mount | The session is a cookie, so the page server can read it: `cookies()` and `redirect()` before anything renders | `routing.16` |
| silent | `routing.09` sets `aria-current`, its snippet takes a class function | `NavLink` without `className` also sets the class `active` | `routing.09` |
| silent | `routing.03` assumes a `*` route | Without one, React Router shows its own error element, outside the layout | `routing.03` |
| silent | none | Router `<Form>` and route `action`s | `routing.17` |
| silent | `state.07`: only browser variables | The server's API address can be read at request time, the browser's is fixed at build time | `state.07` |
| (repository) | `rwa pack check --strict` | The original's `Logo` component (a text heading, no image) failed the strict check, which reads file names: renamed `ShopName`, no markup change | none |
| silent | none | The server build has to travel as one file: an artifact upload drops hidden folders such as `.next` | `config.07` |

Right and used here for the first time: `state.04` for the visitor id, cart and favourites in `localStorage`, `render.06` for imported PNG
and SVG files and a `srcSet`, `routing.14` for path addresses, CSS `url()` of assets unchanged.

## Not measured

Adding, editing and deleting products, registration, sending an order, sign-out, scrolling, hover and focus, the real Express and
MongoDB backend, other browsers, streaming, caching, and Tailwind, `useSearchParams`, TypeScript and per-route titles, which this
application does not use. The original opens the sign-in page when a signed-out visitor opens the account menu; the port keeps
it, unmeasured.

The carousel pictures belong to the original's repository and are fetched at build time. They are not stored here.
