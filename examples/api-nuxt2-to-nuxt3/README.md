# Nuxt Hacker News: Nuxt 2 `serverMiddleware` to Nuxt 3 Nitro routes (API proof)

The API proof of `nuxt2-to-nuxt3` on [nuxt/hackernews](https://github.com/nuxt/hackernews) at
`8b4413eb4388c3e0ac31cd53aa339084b604a9bd` (MIT), pre-registered in
[packs/nuxt2-to-nuxt3/proof/PREREG.md](../../packs/nuxt2-to-nuxt3/proof/PREREG.md). The same rig builds and starts both sides for
the web proof ([packs/nuxt2-to-nuxt3/examples/hackernews](../../packs/nuxt2-to-nuxt3/examples/hackernews/)).

- `pins.env`: the original's repository and commit.
- `rig/rig.sh`: `fetch`, `build-old` (node 16, the original's `yarn.lock`, `nuxt build`), `build-new` (node 22, `npm ci`,
  `nuxt build`), `up`, `up-side`, `restart new`, `reset`, `logs`, `down`. Each image changes one line: the Hacker News Firebase
  address becomes the offline mock (`rig/mock/server.mjs`, our own data, no network). `rig/clock.cjs` fixes both servers' clock
  to 2 March 2026 12:00 UTC.
- `hackernews.api.json`: 40 requests in five groups (feeds, items, users, methods, errors that are never answered), every one sent
  to both sides, one noise run, 8-second timeout (an unanswered request on both sides is a match).
- `port/`: the Nuxt 3 port (pages, store, server routes). `rig/mutants.json`: the five pre-registered defects of the server routes.

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-nuxt2-to-nuxt3 out
node scripts/api-proof/mutants.mjs examples/api-nuxt2-to-nuxt3
```

Needs Docker; nothing else runs on the host. Results and their runs: [packs/nuxt2-to-nuxt3/proof/README.md](../../packs/nuxt2-to-nuxt3/proof/README.md).
