# brand generator

Generates the logo kit, the technology logo files and every poster. Not published to npm. The brand itself (mark, clear
space, colours, type, do and don't) is described in [docs/BRAND.md](../docs/BRAND.md).

```sh
cd brand
npm ci
node build.mjs              # logo kit, tech logos, every poster (needs Chrome: CHROME=/path/to/chrome if not found)
node build.mjs posters      # or: logo, tech
node build.mjs facts        # refresh posters/facts.json from the proof ledger (see below)
npm run check               # no Chrome, no ledger: kit, logos, posters current and honest
```

Rendering (`node build.mjs`, `rwa poster`) needs Node 22 or later: it drives Chrome over Node's global WebSocket. On Node 20 it
stops with that message before Chrome starts. `npm run check` runs on Node 20.

- `logo/src/mark.svg` and `logo/src/lockup.svg` are the two logo sources; `src/kit.mjs` derives every other logo file and
  copies the ones the docs site and the README use.
- `src/facts.mjs` reads the proof ledger through the docs site's data layer (`site/scripts/lib/model.mjs`) and writes
  `posters/facts.json` and `posters/pack-status.json`. Refresh them after a ledger change:
  `npm run build && node dist/src/cli.js ledger pull` in the repository root, then `node build.mjs facts && node build.mjs`.
  `scripts/check-proofs.mjs` fails when facts.json and the ledger disagree. You normally do not do this by hand: the `Ledger facts`
  workflow regenerates all of it and opens a pull request ([docs/ci.md](../docs/ci.md#ledger-facts)).
- `src/posters.mjs` has every poster as an HTML template, set in the brand fonts (`fonts/`) and rendered by one headless
  Chrome over the DevTools protocol (`src/lib.mjs`, no npm browser dependency). The renderer also reports text that
  overflows its box, leaves the canvas or overlaps another block, and the build fails on it.
- `src/tech.mjs` draws a technology: its logo on a white plate when `tech/allowlist.json` allows it, otherwise our own
  category glyph, always with the name. `THIRD-PARTY-LOGOS.md` is generated from the allow-list.

## Add a poster

- A kind of migration: add an entry to `KINDS` in `src/posters.mjs` (a headline, a sub line and rows of
  `{ from, to: [...], packs: [...] }` with technology ids from the allow-list). Packs that are not verified are shown as
  "Experimental" or "No proof yet" automatically.
- A proof poster (a real application we proved): commit the original's and the port's capture of one passing state per
  theme, add an entry of `"kind": "proof"` to `captures.json` (pack, `ledgerEntry` key, application name, credit line,
  licence, the captures and their crop), run `node build.mjs facts` with the ledger pulled (it writes
  `posters/proof-entries.json`), then `node build.mjs`. The numbers are never typed: they come from the entry.
- A pack: nothing to do. Every pack the ledger counts as verified gets `posters/packs/pack-<id>.png` and every pack gets a
  social card in `posters/og/packs/`. `rwa poster <pack>` renders one on demand.
- Then `node build.mjs` and `npm run check`, and look at the PNGs.

## Poster claims need a verified pack

A poster may claim a verdict ("N of N match") only when the proof ledger counts the pack as verified.
`posters/pack-status.json` holds those packs (written by `node build.mjs facts`); `node scripts/check-proofs.mjs` (CI)
fails when that file or `facts.json` and the ledger disagree, and `npm run check` fails a poster that claims a verdict
for a pack not in the file, uses verdict words without one, mentions AI, says "app" or lacks the trademark line.

## Add a technology

See "Adding a technology" in [../TRADEMARKS.md](../TRADEMARKS.md): an allow-list entry with the guideline URL, the date,
the quoted clause and the decision, then `node build.mjs tech`.
