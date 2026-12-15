# Web to web (framework migrations, same browser)

Experimental. This page says what has been measured and what has not.

A web-to-web migration (Vue to React, Angular to React) has an advantage that web to native does not: **both sides run in the
same browser**. The same Chrome, the same fonts, the same viewport, the same data. Two checks follow from that:

| Check | Command | What it reads | Use it for |
|---|---|---|---|
| Replica (pixel) | `rwa web compare <orig> <port> --pixel --device <profile>` | The screenshot of each state: ink match, largest diff cluster, flat-surface colour (the rule of the native replica mode) | The default. It sees a one-space gap, a 4 px shift and a slightly different green |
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
rwa web compare out/desktop/vue out/desktop/react --pixel --device desktop-1280 --diff-dir out/desktop/diff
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
| [`vue-to-react`](../packs/vue-to-react) | experimental | One sample, the Conduit app (11 states), two viewports. Results in [packs/vue-to-react/proof](../packs/vue-to-react/proof/README.md) |
| [`angular-to-react`](../packs/angular-to-react) | experimental | None. Mappings with evidence, a pinned sample and a list of what a proof needs |

`rwa assess` reads Vue, Angular and Svelte projects (routes, router mode, state and UI libraries with their React equivalents)
and names the pack that covers the pair, or says there is none. Svelte has no pack yet.

## Strict or default thresholds?

**Recommendation: strict (`--max-diff-px 0`) should become the default for same-browser pairs, once the noise floor is measured as 0 px
for the original.** On the Conduit sample the default thresholds missed a one-word text change, a lost space and two text-node
splits that strict mode caught, and the original differs from itself by 0 px, so a differing pixel is a real signal. The 4 px that
`article` differed by were found and fixed in the port (Vue and JSX build different text nodes for the same words, see
[what the check sees](../packs/vue-to-react/mappings/what-the-check-sees.md)); strict now passes 22 of 22 states. Making `--pixel`
derive its budget from `--noise` pairs (0 when the noise runs are clean), with the explicit flag as a justified override, is the next
change. Until then `gate.sh` reports both columns.

## Reproduce in CI

The [web-proof workflow](../.github/workflows/web-proof.yml) builds both apps with the pair's `gate.sh` on a hosted Ubuntu runner,
using the Chrome on the image, runs both checks, prints a table to the job summary and uploads the captures. It takes the gate
path as an input, so a new pair needs a `gate.sh` and nothing else:

```bash
gh workflow run web-proof.yml -f gate=packs/vue-to-react/examples/conduit/gate.sh
```

Dispatch it only for refs a maintainer has read: the gate runs the port's own build.

**It does not write the proof ledger yet.** The ledger ([proof-ledger.md](proof-ledger.md)) takes only `parity-report.v0.json` from a
judge job that is separate from the port build. This workflow builds and judges in one job and emits web report formats, so a
run is evidence for the pack's README, not a ledger entry; see the web row in [proof-requirements.md](proof-requirements.md).

## Contributing a pair

Any `<framework>-to-react` (or `<framework>-to-<framework>`) pair that runs in a browser fits. To add one:

1. `rwa new pack` and pick the web driver; folder name `<from>-to-<to>`.
2. Pick an MIT (or other permissive) sample with a real router and a deterministic data source; pin the commit.
3. Write the flow file and a `gate.sh` modelled on [`conduit/gate.sh`](../packs/vue-to-react/examples/conduit/gate.sh).
4. Port, capture, compare. Report every state, including the failing ones. Add seeded defects
   ([`mutants.sh`](../packs/vue-to-react/examples/conduit/mutants.sh)).
5. Dispatch the workflow and link the run in `pack.yaml` (`proof.ci_run`) to move toward `verified`.

**Open call: prove `angular-to-react`.** The mappings exist; nobody has ported an Angular app with them. The Angular RealWorld
app (MIT, pinned in the pack) is the natural first proof, and the data fixtures for it already ship in the Vue example. Svelte to
React has no pack: the same shape applies, and `rwa assess` already counts SvelteKit routes, stores and runes.

## What is not proven

- Any framework pair other than Vue 3 to React on one sample app.
- Behaviour after the first paint (favourite, follow, comments, editing), scrolling below the first viewport, hover and focus,
  animations (switched off for capture), dark mode.
- Browsers other than Chrome. Pixel results depend on the browser build and the fonts of the machine: compare captures taken on
  the same machine in the same run.
- Server rendering (Nuxt, Angular SSR, SvelteKit): capture the client build.
