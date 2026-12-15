# brand generator

Generates the logo kit, the technology layer and every poster from committed reports. Not published to npm.

```sh
cd brand
npm ci
npm run build            # everything (needs Chrome: CHROME=/path/to/chrome if auto-detect fails)
node build.mjs logo      # or: tech, posters
npm run check            # no Chrome: SVG outputs, allow-list, and "posters match the reports"
```

- `src/logo.mjs` mark geometry (one source of truth), `src/kit.mjs` the kit, `src/tech.mjs` allow-list driven tech layer.
- `src/data.mjs` reads the real numbers; `src/posters*.mjs` draw; `src/scene.mjs` is the toolkit (outlined text, grid, frame).
- Rendering uses one headless Chrome over the DevTools protocol (no npm browser dependency).
- Add a poster: write a function returning a 1280 x 640 composition in `src/posters.mjs`, add it to `POSTERS` in `build.mjs`.
  Launch sizes and docs OG images are derived by `fit()`.
- Add a technology: see "Adding a technology" in [../TRADEMARKS.md](../TRADEMARKS.md).
