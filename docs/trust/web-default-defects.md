# The default checks of a web pair: seeded defects, before and after

Users who cannot reach a strict budget of 0 px rely on the default checks: the structural check (`rwa web compare`) and the
pixel check with the default thresholds (`rwa web compare --pixel`, `--tolerant` is the same rule). This page says what each
of them missed on the seeded defects of the two verified web packs, why, what changed, and what did not.

Defects: `packs/angular-to-react/examples/conduit/mutants.sh` (8) and `packs/vue-to-react/examples/conduit/mutants.sh` (7),
captured on a GitHub-hosted runner (desktop-1280, states home and article). The captures that matter are committed in
[`examples/web-trust/seeded`](../../examples/web-trust/seeded) (only the states a defect changes) and
`node scripts/web-proof/rejudge-mutants.mjs examples/web-trust/seeded/<pack>` reproduces the "after" table offline;
`test/web-seeded-defects.test.ts` fails when a verdict moves. Columns: structural, pixel with the default thresholds, pixel
strict (budget = noise floor of the original, 0 px here); "combined default" fails when the structural or the default pixel check does.

## Before (the judge of main at 09614a4, committed `proof/results/mutants.tsv`, hosted run 49898295839)

| Defect | structural | pixel default | strict | combined default |
|---|---|---|---|---|
| Angular: text-changed | fail | **pass** | fail | fail |
| Angular: element-missing, block-shifted | fail | fail | fail | fail |
| Angular: colour-slightly-off | **pass** | fail | fail | fail |
| Angular: whitespace-lost, nbsp-dropped | **pass** | fail | fail | fail |
| Angular: text-node-split-counter | pass | pass | fail | **pass** |
| Angular: active-class-dropped | pass | **pass** | fail | **pass** |
| Vue: element-missing, block-shifted | fail | fail | fail | fail |
| Vue: colour-slightly-off | **pass** | fail | fail | fail |
| Vue: text-changed | **pass** | **pass** | fail | **pass** |
| Vue: whitespace-lost | **pass** | **pass** | fail | **pass** |
| Vue: text-node-split-counter, text-node-split-link | pass | pass | fail | **pass** |

Caught by the combined default: Angular 6 of 8, Vue 3 of 7. Structural alone: 3 of 8 and 2 of 7. Pixel default alone: 5 of 8 and 3 of 7.

## Why each miss (in code)

| Miss | Reason |
|---|---|
| Angular text-changed, pixel | 27 differing pixels are 99.91 % ink match on the whole screen; the 98.5 % limit is a share of the whole screenshot |
| Vue text-changed, structural | the link's name is its `aria-label` (`global-feed`). Controls were keyed and compared by name; the text they show was never read, and 118 vs 111 px is inside the platform size floor (10 % + 4 px) |
| active-class-dropped | a control's text colour was never compared (only `text` items had `fg`), borders were not in the tree, and 359 px with no 3 x 3 solid block is 98.74 % ink and cluster 0 |
| whitespace-lost, nbsp-dropped | the text key removes whitespace (`compact`), a space is 1.4 to 5 px, inside the platform floor of 8 px position and 10 % + 4 px size; the pixel check passes Vue's 1276 px at 98.87 % |
| colour-slightly-off, structural | dE 5 against a platform floor of 14 |
| text-node-split-* | see below |

## What changed

Structural check, only when BOTH trees come from the web driver (one browser on both sides). Trees against a native tree are
byte-identical to before (checked, below).

- **Same-browser tolerances** (`SAME_BROWSER_TOLERANCES`): position 1 px, sizes 2 % + 1 px, colour dE 3, type scale 2 %. The platform
  floor exists because native text engines differ; here they cannot. Measured: the original against itself, and each verified
  port against its original, differ by exactly 0 in position, size and colour in all 42 state/viewport pairs. Measured noise still only widens the floor.
- **Visible text of a control** (the new driver adds `shown`: the text of the subtree, whatever the accessible name says) is compared
  when the names match. Older captures use the control's own text.
- **Text colour of a control** is compared like the colour of a text.
- **Declared state, border, underline, opacity** (new driver fields `states`, `style.borders`, `decoration`, `opacity`; compared when
  both captures have them): checked, selected, `aria-current`, `aria-expanded`, `aria-pressed`, disabled; each side's border width and colour; underline; opacity.
- **Image names**: the accessible name of each matched image (`alt`, `aria-label`, `aria-labelledby`; an `svg` or `role="img"` icon
  too) must be the same; an emptied alt draws nothing, so neither the pixels nor the geometry see it
  ([#306](https://github.com/farisbasha/rewrite-anything/issues/306)). Re-judged on every committed pair of web trees (296 pairs,
  49 folders): the clean pairs (original against itself) give no image finding; the 12 pairs that do (two seeded captures of
  different pages compared with each other) already failed on other findings, so no verdict flips.

Pixel check: **local ink match** (`web-pixel-local.ts`). Counted diff pixels within 8 CSS px of each other form a region; the region's
bounding box, widened by 8 CSS px, holds some ink (pixels that are not a flat surface in either capture); the existing 98.5 % limit
is applied to that. Regions of fewer than 8 counted pixels are specks and are left to the strict budget, as the default always did.
A budget never switches this off; a noisy original lowers the local limit to its own worst region and no further.

## After

| Defect | structural | pixel default | strict | combined default |
|---|---|---|---|---|
| Angular: text-changed | fail | fail | fail | fail |
| Angular: element-missing, block-shifted, colour-slightly-off, whitespace-lost, nbsp-dropped, active-class-dropped | fail | fail | fail | fail |
| Angular: text-node-split-counter | pass | pass | fail | **pass** |
| Vue: element-missing, block-shifted, colour-slightly-off, text-changed, whitespace-lost | fail | fail | fail | fail |
| Vue: text-node-split-counter, text-node-split-link | pass | pass | fail | **pass** |

Combined default: Angular 7 of 8, Vue 5 of 7. Structural alone 7 of 8 and 5 of 7, pixel default alone 7 of 8 and 5 of 7. Strict is unchanged (15 of 15).
The same run, on a hosted runner with the new driver (run 49903668374), gave the same table.
Active-class-dropped is now caught by the colour of the control (dE 69) and by its lost 2 px bottom border; text-changed in Vue by the visible text of the link.

A third pack was re-judged later with the same judge, captured again because the old driver did not record declared states: React + Vite
to Next.js, nine defects on a Mac with Chrome 159 ([table](../../packs/react-vite-to-nextjs/proof/README.md#seeded-defects)). Combined
default: 8 of 9 (structural alone 7, pixel default alone 7, strict 7). `aria-current-dropped` moves no pixel and is caught by the
declared state; `text-node-split-counter` moves no pixel there and is missed by everything, the strict budget included.

## The split text node is not decided "identical": it is allowed by the default, on evidence tuned on Conduit only

A text node split into pieces (`({n})` in JSX against one node in an Angular template) is not pixel-identical: the glyph after the
boundary lands on a different sub-pixel position. 1, 3 and 6 pixels are counted by the comparator (18 to 48 differ in some channel),
all on one glyph ([crops](web-default/split-nodes.png): original, port, difference, 8 times). The text, the words and the
accessible name are the same. The strict budget catches all three; the default checks do not, and this is a decision, not an oversight:

- the structural check has nothing to see (same text, same boxes within 1 px);
- the pixel rule gives 0.9 to 1.2 % of the local ink, below 1.5 %, and 1 to 6 pixels are fewer than the 8 of a region.

How much that depends on the two numbers I chose (gap and widening, in CSS px; worst region, share of the local ink that differs).
Real defects stay at 11 % or more from 4 to 16 px; the splits only fail when the widening is 4 px (2.9 to 3.8 %):

| gap / widening | split counter (Angular, Vue) | split link (Vue) | text-changed (Angular, Vue) | active class | whitespace-lost (Angular, Vue) |
|---|---|---|---|---|---|
| 8 / 4 | 2.9, 3.1 % | 3.8 % | 50, 38 % | 98 % | 52, 47 % |
| **8 / 8 (chosen)** | **1.2, 0.9 %** | **1.2 %** | **34, 26 %** | **97 %** | **43, 47 %** |
| 8 / 12 | 0.8, 0.5 % | 0.8 % | 26, 20 % | 95 % | 37, 42 % |
| 16 / 16 | 0.6, 0.3 % | 0.6 % | 13, 11 % | 54 % | 25, 23 % |

Honest limits of this choice:

- The widening of 8 px and the floor of 8 px were set after looking at these 15 captures; the floor was added after two existing
  tests (`web-pixel.test.ts`, `web-budget.test.ts`) failed because a lone dot of 8 px, and isolated dots, were forgiven by the old
  default. One test was changed from an 8 px to a 4 px speck (its point, a difference the default forgives, is kept); no assertion was loosened.
- One app family (Conduit, two frameworks), one Chrome, one machine. Nothing here is a held-out sample. The only other web-to-web
  proof I could re-judge (React + Vite to Next.js, another lane's branch run 49896296213, 22 states at 0 px) also passes unchanged.
- A port whose text renders a sub-pixel off in many places will pass the default and fail the strict budget. The default is still
  not a proof; strict is.

## No harm

Same captures, main's judge and the new one:

- Hosted re-run of both verified proofs with the new judge and driver (run 49903668374): Angular 20 of 20 pass, Vue 22 of 22 pass.
- The original against its second capture and the port against the original, structural and pixel default, all 42 state/viewport
  pairs of both packs: 0 failures, 0 findings, 0 differing pixels (84 pair judgements per check).
- React + Vite to Next.js (not yet on main): 22 of 22, unchanged.
- Every committed web-to-native capture group of `react-web-to-expo` (shiyi, habit-tracker, notes, todomvc, gymlog) and `nextjs-to-expo`,
  with and without noise: the structural JSON is byte-identical before and after, including the recorded failures.
- The 23 states of `web-a` against `web-b` in those groups (real apps, old driver, same browser, the new 1 px / 2 % / dE 3 floor): 0 findings.
- Native self-test (`rwa selftest --compare`), the committed capture sets (`scripts/trust/check-captures.mjs`) and the conformance
  tables: unchanged except `web-pixel`, which gains 4 default-threshold cases (30 of 30 caught, 0 of 9 benign, 0 of 3 clean).

Not covered: `aria-expanded`, `aria-pressed` and the like are only judged where the new driver reports them, and no recorded state
exercises them beyond the unit tests (`test/web-same-browser.test.ts`); `aria-current` is exercised by the third pack above.
