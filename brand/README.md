# brand generator

Generates the logo kit, the technology layer and every poster from committed reports. Not published to npm.

```sh
cd brand
npm ci
npm run build            # everything (needs Chrome: CHROME=/path/to/chrome if auto-detect fails)
node build.mjs logo      # or: tech, posters
npm run check            # no Chrome: SVG outputs, allow-list, and "posters match the reports"
```

- `src/logo.mjs` mark and logotype geometry (one source of truth), `src/kit.mjs` the kit, `src/tech.mjs` allow-list driven tech layer.
- `src/data.mjs` reads the real numbers and findings; `src/grid.mjs` the 12-column grid; `src/frames.mjs` the device
  frames, cards and the "=" / not-equal signs; `src/posters.mjs` the poster specs and arrangements (split, T, banner,
  stack); `src/model.mjs` the composed model and the poster checks; `src/kit-draw.mjs` outlined text and images.
- Rendering uses one headless Chrome over the DevTools protocol (no npm browser dependency).
- Add a poster: add a spec to `SPECS` in `src/posters.mjs` (headline lines, a `visual(sc)` that draws with the frames,
  the band, and what the data says: `allPass`, `difference`; see docs/BRAND.md) and any screenshot it uses to `SHOTS` in
  `build.mjs`. It is built in light and dark, and `npm run check` runs the poster rules on it. Launch sizes are laid out
  again from the same spec (base, banner, stack), not scaled down.
- The onion mark sources in `logo/src/` are drawn by `tools/onion-mark.py` (`pip install shapely`); edit the script and rerun it, or replace the SVGs by hand.
- Pick the logotype: `"logotype"` in `tokens.json` (`equals` or `hyphen`), then `npm run build`.
- Add a technology: see "Adding a technology" in [../TRADEMARKS.md](../TRADEMARKS.md).

## Poster claims need a verified pack

A pack poster may claim a verdict ("N of N match", a band, the "=" sign) only when the proof ledger counts the pack as verified. This kit has no ledger, so `posters/pack-status.json` holds the verified packs that have a poster; `node scripts/check-proofs.mjs` (CI) fails when that file and the ledger disagree, and `npm run check` fails a poster that claims a verdict (`verdict: true` in its spec, an "=", or words like "match" and "looks the same") for a pack that is not in the file. An experimental pack's poster says so and shows its gate result instead (see `pack-react-web-to-expo` in `src/posters.mjs`); any number from one sample is labelled as that sample's.
