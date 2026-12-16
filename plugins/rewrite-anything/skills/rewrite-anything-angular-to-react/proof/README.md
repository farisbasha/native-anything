# Proof

One sample, measured 16 December 2026 on GitHub-hosted runners. The pack's status is whatever `rwa ledger show angular-to-react`
says; this page is the evidence behind it. The ledger entry is `angular-to-react/2026-12-16-49887974216`: the hosted web proof run
[49887974216](https://github.com/farisbasha/rewrite-anything/actions/runs/49887974216), dispatched on `main`, attestation verified,
port tree `b1912870a4`, judge `897631406e`, no waivers. Showcase run: 49887974216

- Original: the Angular RealWorld (Conduit) app, Angular 21.2 (zoneless, standalone components, signals, built-in control flow,
  path routing), pinned at `a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c` (MIT), built with `ng build` after one recorded change:
  the line that prefixes every request with the public demo API now points at the offline mock.
- Port: [port](../examples/conduit/port), React 19, react-router 7, Vite 6, plain `useState` and one context, the original's
  stylesheet and SVG assets unchanged (the logo is fetched from the pinned commit at build time, hash-checked).
- Both built against [one offline mock API](../examples/conduit/mock-api) and captured by `rwa web capture` in the same headless
  Chrome (the one on the runner image), frozen clock, seeded random, animations off.
- Viewports: phone 384 x 762 dp at 2.8125x (touch) and desktop 1280 x 900 at 1x.
- 10 states: home, tag feed (a tap on a popular tag), article, profile, profile favourites, login, register, and, after the
  sign-in form, home signed in, settings and editor. The sample has no `**` route, so there is no not-found state.
- Reproduce: [gate.sh](../examples/conduit/gate.sh) (build both, capture, judge, report), or the
  [web-proof workflow](../../../.github/workflows/web-proof.yml): `gh workflow run web-proof.yml -f pair=angular-to-react-conduit`.

## Result (first run of the first port)

| Viewport | Structure (10 states) | Replica, default thresholds (10 states) | Replica, strict (0 px budget) |
|---|---|---|---|
| desktop-1280 | 10 PASS | 10 PASS (ink match 100 %) | 10 of 10 at 0 px |
| galaxy-a22-5g | 10 PASS | 10 PASS | 10 of 10 at 0 px |

Ledger run [49887974216](https://github.com/farisbasha/rewrite-anything/actions/runs/49887974216) (on `main`; the committed
[results/proof-report.v0.json](results/proof-report.v0.json) is that run's report, 20 of 20 states pass, noise floor measured,
Chrome 158.0.8127.88, ubuntu26 image 20261129.15.1). The same result came from two earlier runs of the pull-request branch
(49866518474 before the rebase, 49883477067 after), so the port was not touched between them except the logo fetch. The screenshots of
the original and the port are byte-identical in every state at both sizes (same md5 for all 20 pairs of the branch run 49883477067 and
the three pairs kept in `img/` from the main run).

- Raw reports: [results/](results): per viewport `structural.json`, `pixel.json` (budget = the noise floor of the original, 0 px),
  `pixel-tolerant.json` (default thresholds, for comparison) and `pixel-noise-original.json` (the original against itself).

Noise floor: the Angular original captured twice differs by 0 px in every state at both sizes, so the pixel budget is 0 px.

The first hosted run of the first port passed every state, so there was no fix loop to report. Before the port was written, the built
original's DOM was read (host elements, text nodes with their spaces, classes, `hidden` attributes) and the Vue proof's rules
([what-the-check-sees.md](../../vue-to-react/mappings/what-the-check-sees.md)) were applied up front; the rules in
[what-the-check-sees.md](../mappings/what-the-check-sees.md) are what that reading produced, and the seeded defects below show which of
them the checks see.

## Seeded defects (home and article, desktop, hosted runner)

Eight defects, one at a time, in a copy of the port ([mutants.sh](../examples/conduit/mutants.sh), run 49877001524 on a hosted
runner from a throwaway branch that ran only that script; the table is [results/mutants.tsv](results/mutants.tsv)):

| Defect | Structure | Replica | Replica strict |
|---|---|---|---|
| tab text changed (Global Feed to Global Feeds) | caught | not caught | caught |
| element removed ("Read more...") | caught | caught | caught |
| block shifted 40 px | caught | caught | caught |
| brand colour a few levels off | not caught | caught | caught |
| one leading space lost between icon and label | not caught | caught | caught |
| counter `({n})` as three text nodes instead of one (same words) | not caught | not caught | caught |
| `&nbsp;` dropped between icon and label | not caught | caught | caught |
| `active` class of the current tab forgotten | not caught | not caught | caught |

Done-when.02 asks for a missing text, a wrong colour and a shifted block: all three fail. Only the strict budget (the original
captured twice as `--noise`) sees all eight; the default pixel check misses a text change, a split text node and a lost class,
and the structural check misses five. This is a limit of the default thresholds, reported as found.

## What the pack learned

The rules in [mappings/what-the-check-sees.md](../mappings/what-the-check-sees.md) come from reading the original's DOM and from the
defects above. What each one rests on:

| Rule | Basis |
|---|---|
| check.01 whitespace, check.02 text nodes, check.03 `&nbsp;` | seeded defects `whitespace-lost`, `text-node-split-counter`, `nbsp-dropped`: caught by the strict check; the two about spaces are also caught by the default replica, the split text node is not |
| check.04 host elements, check.05 active links | read from the original's DOM; the port follows them and passes at 0 px; no run measured the alternative |
| check.06 class order and `[ngClass]` | seeded defect `active-class-dropped` |
| check.07 to check.13 | read from the original's sources and DOM; the states they touch pass at 0 px |

## Not measured

Other Angular apps (Material, NgRx, validation messages, lazy modules, `@angular/ssr`), scrolling below the first viewport, hover
and focus, animations, behaviour after the first load (favourite, follow, comments, editing, the retry of an unavailable API:
ported, not exercised), dark mode, other browsers or machines, Angular versions other than 21.2. The pack was proven on one sample
whose markup the RealWorld project also ships for other frameworks, which is why the first port could be matched this closely;
another app is the next test. Fonts and the browser build change pixels: compare captures of one run only.

## Screenshots in `img/`

Three states at desktop-1280 from the main run, original and port next to each other. Each pair is one image, stored twice:

| Files | sha256 |
|---|---|
| `img/home@desktop-1280-original.png`, `img/home@desktop-1280-port.png` | `96a7c661783afda0e35f5b7f768be33f6daacc95651d00461e4e72dbe69c7fa9` |
| `img/article@desktop-1280-original.png`, `img/article@desktop-1280-port.png` | `409e7f260ce33810aafa6c53fc81d6980b26bfeefecf5572830311e2ca0982bd` |
| `img/home-signed-in@desktop-1280-original.png`, `img/home-signed-in@desktop-1280-port.png` | `92e5e88956bce622c274465f4207ea98d3b67c5d99ed2aa7364abc337aac692b` |
