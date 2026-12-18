# CSS generated content is drawn text (judge change, 17 Dec 2026)

What a user sees is the drawn text, and the accessible name computation includes CSS generated content (accname 1.2, step 2F.ii). The web
driver left it out: the eighth sample's header link draws only its `::before` ("+ Bill"), and the web tree listed it as a link with an empty
name, while the port named it "+ Bill" (`missing link ""`, `extra link "+ Bill"` in every reached state of run 50081006297).

## The change (web driver, page-script.ts)

- A literal string in `content` of an element's `::before` or `::after` is part of its accessible name, the text a control shows (`shown`),
  its own text, and a run of its declared look (in the pseudo-element's colour, size and weight).
- Left out: `none`, `normal`, any `content` with a counter, `attr()` or a quote mark (the browser renders those from state the DOM does
  not say; the whole `content` is left out, not guessed), and glyphs of the private use area (an icon font's picture, not text).
- `aria-label` still wins, as in the accessible name computation.

Tests first: `test/web-generated-content.test.ts` was committed before the change and failed on the old driver (fb box, Chromium 158: the link's
name `''`, expected `+ Bill`); its second part (own text, look runs, the icon-font glyph) was also committed and seen failing before that part of
the change.

## Effect on every sample, before and after

A driver change does not change recorded trees, so the effect was measured where it happens: each original was built at its pinned commit and
captured with its flow by the old driver (main) and the new one, on the same machine, and the trees compared item by item (name, shown text,
own text, look runs).

| Sample | Generated strings in the built CSS | Items that change |
|---|---|---|
| 1 shiyi | none | 0 (cannot change) |
| 2 notes (react-bootstrap) | `"— "` (Bootstrap's `.blockquote-footer`, not used by the app) | 0 of 6 states |
| 3 habit-tracker | none | 0 (cannot change) |
| 4 todomvc | `×`, `❯`, quote marks (todomvc-app-css: the hover-only destroy button and the toggle-all label, neither listed) | 0 (the one state the web flow reaches here; the recorded trees list neither control) |
| 5 gymlog | none | 0 (cannot change) |
| 6 guarita-log | none | 0 (cannot change) |
| 7 Taskify | none (a `"content:"` match was JavaScript) | 0 of 14 states |
| 8 GroceryMart | `"+ Bill"` | the header link in all 15 states: name, shown text, own text and look run `'' -> '+ Bill'` |

So samples 1 to 7 judge exactly as before (and every recorded sample re-judged with the new judge gives the same table, byte for byte). For the
eighth sample, its recorded web trees with exactly those 15 items as the new driver reads them, judged against its recorded port trees:

| State | Before | After |
|---|---|---|
| bill-detail | FAIL not reached | FAIL not reached |
| customer-delete-confirm | FAIL not reached | FAIL not reached |
| customer-detail | FAIL not reached | FAIL not reached |
| customer-form-invalid | FAIL not reached | FAIL not reached |
| settings-reset-confirm | FAIL not reached | FAIL not reached |
| bills | FAIL 22/23, 140.1 dp, dE 1 | FAIL 23/23, 140.1 dp, dE 96 |
| customers | FAIL 24/25, 4.6 dp, dE 1 | FAIL 25/25, 4.6 dp, dE 96 |
| customers-no-match | FAIL 16/17, 4.6 dp, dE 6 | FAIL 17/17, 4.6 dp, dE 96 |
| menu | FAIL 33/34, 4.6 dp, dE 1 | FAIL 34/34, 4.6 dp, dE 50 |
| product-form-invalid | FAIL 52/56, 70.3 dp, dE 63 | FAIL 53/56, 70.3 dp, dE 63 |
| products | FAIL 32/33, 4.6 dp, dE 6 | FAIL 33/33, 4.6 dp, dE 96 |
| products-scrolled | FAIL 41/41, 7.0 dp, dE 0 | FAIL 41/41, 7.0 dp, dE 0 |
| reports | FAIL 20/21, 232.7 dp, dE 3 | FAIL 21/21, 232.7 dp, dE 96 |
| reports-scrolled | FAIL 16/17, 44.3 dp, dE 0 | FAIL 16/17, 44.3 dp, dE 0 |
| settings | FAIL 21/22, 4.0 dp, dE 1 | FAIL 22/22, 4.0 dp, dE 96 |

**No verdict flips** (the eighth sample stays NO-GO as recorded; this is information). What changes is that the header link is now matched
(coverage 100 % in seven states) and judged: its look shows a real difference the old tree hid (a black button in the port, white in the original,
dE 96), and its text on the control ("+ Bill" in the original, "+ Bill ↪" drawn as one Text in the port). Self-test before and after: identical.
