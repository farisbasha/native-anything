---
name: rewrite-anything-vue-to-react
description: Port a Vue 3 app to React one route at a time and check each state against the Vue original in the same headless Chrome, with a pixel (replica) comparison first and a structural comparison (texts, controls, order, geometry, colours) as the fallback. Use when asked to migrate, rewrite or port a Vue (or Nuxt client side) app to React, or to check a React page against a Vue page.
---

# rewrite-anything pack: Vue to React, checked in the same browser

You port routes. The `rwa` CLI checks them. Both apps run in the same headless Chrome at the same viewport with the same data,
so two checks are possible:

- **Replica** (`rwa web compare --pixel --noise <orig-a>,<orig-b>`): pixel match of each state's screenshot, with the number of
  differing pixels allowed taken from the original against itself (0 px when it is clean). It catches spacing, whitespace, colour,
  text-node and font differences that a structural check tolerates.
- **Structure** (`rwa web compare`): the two element trees, matched by content and reading order: texts, controls (name, role),
  order, positions, sizes, colours. It survives small layout differences a different text engine would cause.

Try replica first. Fall back to structure for a state only when pixels cannot match for a reason you can name, and say so.
A state is done when the check you promised prints **PASS**. Never edit tolerances to make a state pass.

Status: experimental. Measured on one sample (the Conduit app, 11 routes and states) at two viewports. Not measured: other
Vue apps, Nuxt server rendering, scrolling beyond the first viewport, hover and focus, animations, behaviour after the first
load, other browsers. Say so in your report.

Requirements: Node 20+, Chrome or Chromium (`CHROME_BIN`), pnpm or npm for the two builds. Run `npx rewrite-anything doctor` first.
Run Chrome on a CI runner or a spare machine if your own is busy.

## Guardrails

- **Do not change the Vue app.** It is the reference. Read it; never edit it. Build-time environment variables (an API host)
  are allowed, source edits are not.
- **Same data on both sides.** Point both builds at one deterministic data source (a mock API, fixtures, seeded storage). The
  web driver freezes the clock and seeds `Math.random`; do not add your own randomness.
- **Copy the stylesheet and `public/` unchanged.** CSS is not where parity is lost.
- **Honest results.** A state that fails stays failing with the reason written down. Do not hide an element, shrink a viewport
  or add an ignore rule to get a pass. An ignore rule is only for third-party widgets and needs a reason in your report.
- **Keep a `MAPPING.md`** next to the port: Vue file to React file, and each rule you had to learn, with the run that showed it.

## Method

1. **List routes and states.** Read the router: every route, its params, guards and history mode. Write a flow file
   (`snippets/README.md`) with one state per route plus the states that need input (signed in, empty list, a tag feed).
   Use a per-state `"start"` for hash routes (`/#/login`).
2. **Pin the data.** Start the mock API or seed the storage. Build the Vue app with its API host pointed at it.
3. **Capture the original** at a phone and a desktop viewport, twice each (the second run is the noise floor):
   `rwa web capture <built-dir> --flow flow.json --device desktop-1280 --out out/desktop/vue`, and `--device galaxy-a22-5g`.
   Open the screenshots and read them.
4. **Scaffold the React app** with the same bundler. Copy `public/` and the global CSS. Port types and plain TypeScript
   (`utils`, `types`, API clients) unchanged where you can.
5. **Port one route at a time** with `mappings/components-and-templates.md`, `reactivity.md`, `state-and-routing.md` and
   `styles-and-transitions.md`. Keep names: components, hooks, routes, class names, accessible names.
6. **Capture the port** with the same flow and devices into `out/<device>/react`.
7. **Compare.** `rwa web compare out/desktop/vue out/desktop/react --pixel --device desktop-1280 --diff-dir out/desktop/diff`.
   Open the diff images; a failing state shows where. Then run the structural compare with the noise floor:
   `--noise out/desktop/vue,out/desktop/vue-b`. Fix one cause per iteration. Stop after about 15 iterations on one state and
   report what is left.
8. **Seed defects once** (`examples/conduit/mutants.sh` shows five) to confirm each mode fails what it should.
9. **Write down what the check does not cover** (behaviour, scroll, hover, animation, other browsers) and test it another way:
   the app's own tests ported, or a scripted click-through.

## What the two checks can and cannot see

- Replica sees everything that is painted in the first viewport, including a one-space gap and a 4 px shift. It is blind to
  anything below the fold and to state changes after the first paint. Pixel results depend on the browser build and fonts:
  compare captures from the same machine and run.
- Structure reads text, controls, order, frames and colours. Its default tolerances (8 px position, 15 % text size, 10 % control
  size, colour distance 14) let a missing space or a slightly different green through. Use it where replica cannot pass.
- Neither runs your event handlers. Favourite, follow, comment and editor behaviour need their own tests.
- Accessible names are part of the tree. A wrapper in the Vue app can give every link a name by accident; see
  `mappings/what-the-check-sees.md`.

Pitfalls and rules with their evidence are in `mappings/`.
