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
- Pick the logotype: `"logotype"` in `tokens.json` (`equals` or `hyphen`), then `npm run build`.
- Add a technology: see "Adding a technology" in [../TRADEMARKS.md](../TRADEMARKS.md).
