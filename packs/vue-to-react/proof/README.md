# Proof

Experimental. One sample, one machine, measured 16 December 2026.

- Original: the Conduit (RealWorld) app, Vue 3.5, vue-router 5 (hash history), Pinia 3, built with Vite, pinned at
  `741c215ef0f674f90fcb03c5493a1b3a3a7f1b03` (MIT).
- Port: [react-conduit](../examples/conduit/react-conduit), React 19, react-router 7, Zustand 5, CSS modules.
- Both built against [one offline mock API](../examples/conduit/mock-api) and captured by `rwa web capture` in the same headless Chromium
  (Playwright build 1254, Linux, Roboto-matched system fonts), frozen clock, seeded random, animations off.
- Viewports: phone 384 x 762 dp at 2.8125x (touch) and desktop 1280 x 900 at 1x.
- 11 states: home, tag feed, article, profile, profile favourites, login, register, not found, home signed in, settings, editor.
- Reproduce: [gate.sh](../examples/conduit/gate.sh) (build both, capture, judge, report), or the [web-proof workflow](../../../.github/workflows/web-proof.yml).
- Raw reports: [results/](results): per viewport `structural.json`, `pixel.json` (budget = the noise floor of the original, 0 px), `pixel-tolerant.json` (default thresholds, for comparison) and `pixel-noise-original.json`; `parity-report.v0.json` is the two comparators folded into one report (`rwa web report`, 22 of 22 states pass, noise measured).

## Result (final run)

| Viewport | Structure (11 states) | Replica, default thresholds (11 states) | Replica, strict (0 px budget) |
|---|---|---|---|
| desktop-1280 | 11 PASS | 11 PASS (ink match 100 %) | 11 of 11 at 0 px |
| galaxy-a22-5g | 11 PASS | 11 PASS | 11 of 11 at 0 px |

The `article` state differed by 4 px at both sizes in the first runs. Cause: text nodes, not fonts or dates (see below); fixed in the port, so strict replica now passes 22 of 22 states at 0 px.

Noise floor: the Vue original captured twice differs by 0 px in every state at both sizes; the structural noise run covers 22 pairs.

## Screenshots in `img/`

Four desktop captures (1280 x 900) used by the poster and the docs: `home` and `article`, original and port. They are byte
copies, not re-encoded, of `captures/{original,port}/desktop-1280/{original,port}-a/<state>.png` from the artifact
`web-proof-vue-to-react-conduit` of the hosted web-proof run
[49682185037](https://github.com/farisbasha/rewrite-anything/actions/runs/49682185037) on `main` (16 December 2026,
22 of 22 states pass, results identical to `results/parity-report.v0.json`). The original and the port are
byte-identical in both states.

| File | sha256 |
| --- | --- |
| `img/home@desktop-1280-original.png`, `img/home@desktop-1280-port.png` | `2e245181520adcedc2a44df93465be12964cd5f408a8fdfe19b5caa6eb95ed50` |
| `img/article@desktop-1280-original.png`, `img/article@desktop-1280-port.png` | `2819e466efa406c638a362359ce8796bce17d0b75e199c24cac8249bd442d49f` |

To take them again: run the web-proof workflow (or [gate.sh](../examples/conduit/gate.sh) on a Linux box) and copy the
same four files from the captures folder.

## How it got there (honest)

Replica failed first. The first port passed the structural check in all 11 states while the pixel check failed 3 desktop states:
a missing space between an icon and a label (`<i /> {title}` in Vue keeps the space, JSX drops it) in the navigation, the
favourite button and the comment footer. The structural check with default tolerances did not see any of them. That is the
reason to run replica first. After the three fixes (documented in [what-the-check-sees.md](../mappings/what-the-check-sees.md)) every
state matches.
### The 4 px of `article`

The diff was three small groups of antialiased glyph pixels (the `Article (0)` and `Unfavorite Article (0)` favourite buttons, and the "sign up to add comments" line), invisible to the eye. Every text node of both pages was measured (`Range.getBoundingClientRect`): the text and the font were identical, but the node boundaries were not. Vue makes `({{ count }})` one node (`"(0)"`) and keeps a link's condensed spaces inside it (`" sign up "`); JSX made `({count})` three nodes and moved the spaces out of the link. Chrome shapes every text node as its own run, so the counter sat 0.5 px and the following block 0.25 px away from where Vue put them. The port now writes the same text nodes (`{`(${count})`}`, `{' sign up '}`) and the screenshots are byte-identical. Both causes are reproduced as seeded defects below (`text-node-split-counter`, `text-node-split-link`); structure and the default replica miss them, strict replica catches them. Not font fallback, not date formatting (the dates match), not subpixel layout of the page itself.

A separate run once failed `register` at phone size at 73 %: the Vue original differed from itself between two captures
(a late third-party font), so the gate now retries a noisy pair up to three times before using it.

## Seeded defects (home and article, desktop)

| Defect | Structure | Replica | Replica strict |
|---|---|---|---|
| tab text changed (Global Feed to Global Feeds) | not caught | not caught | caught |
| element removed ("Read more...") | caught | caught | caught |
| block shifted 40 px | caught | caught | caught |
| brand colour a few levels off | not caught | caught | caught |
| lost space between icon and label | not caught | not caught | caught |
| counter `({n})` as three text nodes instead of one (same words) | not caught | not caught | caught |
| link text without its condensed spaces (same words) | not caught | not caught | caught |

Default thresholds miss a one-character text change and a one-space gap: the structural matcher tolerates a near-identical
text, and the pixel verdict allows a few small clusters. Pass the original's two captures as `--noise`: the budget is then its own noise floor, 0 px.
This is a limit of the default thresholds, reported as found.

## Not measured

Other Vue apps, Nuxt, scrolling below the first viewport, hover and focus, animations, behaviour after load (favourite, follow,
comments, editing), other browsers or machines. The proof reaches the proof ledger through the hosted [web-proof workflow](../../../.github/workflows/web-proof.yml) (the report below is its format, [docs/web-proofs.md](../../../docs/web-proofs.md)); the pack is `verified` because a maintainer-dispatched run from `main` ([web-proof run 49682185037](https://github.com/farisbasha/rewrite-anything/actions/runs/49682185037), ubuntu26 image, Chrome 158.0.8127.88) passed every one of the 22 states (structure and strict replica at 0 px, noise 0 px) and the publish workflow wrote an attested ledger entry for it (`rwa ledger show vue-to-react`; `rwa ledger verify --attest` passes). The first hosted run of the same commit's workflow from the pull-request branch ([49679379384](https://github.com/farisbasha/rewrite-anything/actions/runs/49679379384)) gave the same result; it is not in the ledger (its judge commit was not on `main`). Hosted run before the fix: [web-proof run 49664822533](https://github.com/farisbasha/rewrite-anything/actions/runs/49664822533) (ubuntu-latest, the Chrome on the image) reproduced the same table: 22 of 22 states pass structure and replica, `article` differed by 4 px at both sizes in strict mode, everything else 0 px. Fonts and the browser build differ from the Linux box, and the result did not move; the fixed port is reproduced on the hosted runner by the next web-proof run.
