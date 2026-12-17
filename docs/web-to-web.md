# Web to web (framework migrations, same browser)

Experimental. This page says what has been measured and what has not.

A web-to-web migration (Vue to React, Angular to React) has an advantage that web to native does not: **both sides run in the
same browser**. The same Chrome, the same fonts, the same viewport, the same data. Two checks follow from that:

| Check | Command | What it reads | Use it for |
|---|---|---|---|
| Replica (pixel) | `rwa web compare <orig> <port> --pixel --noise <a>,<b> --device <profile>` | The screenshot of each state: ink match, largest diff cluster, flat-surface colour (the rule of the native replica mode), and a budget of differing pixels = the original against itself (0 px when clean) | The default. It sees a one-space gap, a 4 px shift, a split text node and a slightly different green |
| Structure | `rwa web compare <orig> <port> [--noise a,b]` | The element tree: texts, controls (name, role), order, frames, colours | Where pixels cannot match for a reason you can name, and for the findings with fix hints |

Run replica first, structure second, and report them separately.

## The loop

```bash
# 1. capture the original, twice (the second run is the noise floor), at a phone and a desktop size
rwa web capture ./vue-dist --flow flow.json --device desktop-1280 --out out/desktop/vue
rwa web capture ./vue-dist --flow flow.json --device desktop-1280 --out out/desktop/vue-b
# 2. port, build, capture the port with the same flow
rwa web capture ./react-dist --flow flow.json --device desktop-1280 --out out/desktop/react
# 3. compare
rwa web compare out/desktop/vue out/desktop/react --pixel --device desktop-1280 --noise out/desktop/vue,out/desktop/vue-b --diff-dir out/desktop/diff
rwa web compare out/desktop/vue out/desktop/react --noise out/desktop/vue,out/desktop/vue-b
```

Device profiles: `galaxy-a22-5g` (384 x 762 dp, 2.8125x, touch), `iphone-16` (393 x 852, 3x, touch) and `desktop-1280`
(1280 x 900, 1x). Every state starts from a fresh page load at its own `start` path (hash routes: `"/#/login"`), so states
never depend on each other. The clock is frozen, `Math.random` is seeded and animations are off.

Both apps must read the same data: a local mock API or fixtures, pointed at through the build-time variable the app already
reads. Third-party hosts (fonts, avatars) are either mocked or left in both builds knowingly.

## The packs

| Pack | Status | Proof |
|---|---|---|
| [`vue-to-react`](../packs/vue-to-react) | verified (ledger entry from the hosted run 49682185037, 16 Dec 2026) | One sample, the Conduit app (11 states), two viewports. Results in [packs/vue-to-react/proof](../packs/vue-to-react/proof/README.md) |
| [`angular-to-react`](../packs/angular-to-react) | verified (ledger entry from the hosted run 49887974216, 16 Dec 2026) | One sample, the Angular RealWorld (Conduit) app (10 states), two viewports: 20 of 20 states at 0 px, 8 seeded defects measured. Results in [packs/angular-to-react/proof](../packs/angular-to-react/proof/README.md) |
| [`react-vite-to-nextjs`](../packs/react-vite-to-nextjs) | verified (ledger entry from the hosted run 49910092674, 16 Dec 2026) | One sample, the React + Vite RealWorld (Conduit) app (11 states), two viewports, ported to a Next.js 16 static export. 22 of 22 states at 0 px, 9 seeded defects measured (2 missed by every check, listed). Results in [packs/react-vite-to-nextjs/proof](../packs/react-vite-to-nextjs/proof/README.md) |

`rwa assess` reads Vue, Angular and Svelte projects (routes, router mode, state and UI libraries with their React equivalents)
and names the pack that covers the pair, or says there is none. Svelte has no pack yet.

## Strict or default thresholds?

**Strict is the default for same-browser pairs.** Both sides run in one browser, so the original captured twice differs from itself
by exactly 0 px, and `rwa web compare --pixel` takes the number of differing pixels it allows from that measurement:

```bash
rwa web compare out/desktop/vue out/desktop/react --pixel --device desktop-1280 --noise out/desktop/vue,out/desktop/vue-b
```

- The budget is the worst difference between the two captures of the **original**, over every state. A clean original means a
  budget of **0 px**: any differing pixel in the port fails. It only ever tightens the default thresholds (ink match, cluster size,
  flat-surface colour), it never replaces them.
- A noisy original (a canvas clock, an animation that was not frozen) widens the budget to exactly its own noise, and the report
  says so (`budget.source: noise-floor`). Better: mask or freeze what moves.
- **Without `--noise` the floor is not measured**, the default thresholds judge and the report and the console say so. That is not a
  proof; capture the original twice.
- `--tolerant` means no budget: the default thresholds only. They are stricter than they were: each region of differing pixels is also
  held to the 98.5 % ink match locally, and two web trees are compared with a same-browser floor (1 px, 2 %, dE 3) and read the visible
  text, colour, state and borders of controls. On the seeded defects of both packs the combined default checks now catch 7 of 8
  (Angular) and 5 of 7 (Vue), up from 6 and 3; the misses are text nodes split into pieces (1 to 6 px of sub-pixel glyph edges), which only the strict budget
  catches. Before and after, the reasons and what the choice rests on: [docs/trust/web-default-defects.md](trust/web-default-defects.md).
- **Explicit override.** `--max-diff-px <n>` replaces the derived budget. A number looser than the measured floor (or above 0 when
  nothing was measured) is refused unless it carries `--justification "<why>"`, checked like every other waiver (a placeholder or a
  one-liner fails). In a config file the same override is `{"web": {"pixelBudget": {"maxDiffPx": 5}}}` plus a waiver entry with the id
  `web-pixel-budget` (`kind: "threshold"`, a justification and what it could hide); `rwa waivers audit --config <file>` fails when the
  entry is missing or unjustified, and a justified override is listed in the report's `waivers`.
- The comparator itself is measured: `rwa conformance web-pixel` plants 7 kinds of defect in recorded Conduit screenshots
  (a changed glyph, a missing line, a shifted block, a brand colour 5 to 10 levels off, a lost space, a 1 px shift, one pixel over the
  budget) and 2 benign probes; table in [docs/trust/comparator-web-pixel.md](trust/comparator-web-pixel.md). It is a judge change
  and ships with the committed table; a first version of the colour case missed because it shifted white, see the limits there.

The 4 px that `article` differed by in the first strict runs were found and fixed in the port (Vue and JSX build different text nodes
for the same words, see [what the check sees](../packs/vue-to-react/mappings/what-the-check-sees.md)); strict passes 22 of 22 states.

## Reproduce in CI

The [web-proof workflow](../.github/workflows/web-proof.yml) runs the proof of a pair on a hosted Ubuntu runner with the Chrome on
the image, in four jobs: it builds the port in a job with no token, loads the built port in Chrome in a second job with no token,
then judges screenshots and element trees (data) in the judge job from the judge commit, which also builds the original from its
pinned commit. It prints a table to the job summary, uploads the captures and writes **one proof report v0** (the structural and
the pixel result folded together). A pair is a folder with a `web-proof.json`, so a new pair needs that and its two build scripts
and nothing else:

```bash
gh workflow run web-proof.yml -f pair=vue-to-react-conduit
```

A run started by a maintainer writes the proof ledger ([proof-ledger.md](proof-ledger.md)), so a passing strict run makes the pack
`verified`; the full description (folder contract, jobs, trust split, the `run-proof` label for pull requests, adding a pair) is
[web-proofs.md](web-proofs.md). Dispatch it only for refs a maintainer has read.

## Contributing a pair

Any `<framework>-to-react` (or `<framework>-to-<framework>`) pair that runs in a browser fits. To add one:

1. `rwa new pack` and pick the web driver; folder name `<from>-to-<to>`.
2. Pick an MIT (or other permissive) sample with a real router and a deterministic data source; pin the commit.
3. `rwa new web-proof <pack-id> <name>` writes the folder ([web-proofs.md](web-proofs.md)); fill the flow file and the two build
   scripts, modelled on [`conduit`](../packs/vue-to-react/examples/conduit).
4. Port, capture, compare. Report every state, including the failing ones. Add seeded defects
   ([`mutants.sh`](../packs/vue-to-react/examples/conduit/mutants.sh)).
5. Open the pull request and ask a maintainer for the `run-proof` label (a preview), then for a dispatched run from `main` (the ledger
   entry that makes the pack `verified`).

**Open call: a second Angular app, and Svelte.** `angular-to-react` was proven on the Angular RealWorld app only; a different app
(Material, NgRx, forms with validation messages, lazy modules) will find rules the first one did not. Svelte to React has no pack:
the same shape applies, and `rwa assess` already counts SvelteKit routes, stores and runes.

## What is not proven

- Any framework pair other than Vue 3 to React, Angular 21 to React and React (Vite) to Next.js 16, each on one sample app (the Conduit app in all three). The Next.js proof loads a static export: pages created after the build, server rendering and `next start` are not covered.
- Behaviour after the first paint (favourite, follow, comments, editing), scrolling below the first viewport, hover and focus,
  animations (switched off for capture), dark mode.
- Browsers other than Chrome. Pixel results depend on the browser build and the fonts of the machine: compare captures taken on
  the same machine in the same run.
- Server rendering (Nuxt, Angular SSR, SvelteKit): capture the client build.
