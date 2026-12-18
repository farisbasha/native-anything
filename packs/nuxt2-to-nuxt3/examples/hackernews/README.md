# Nuxt Hacker News: Nuxt 2.15 to Nuxt 3 (pages)

The web proof of `nuxt2-to-nuxt3` on [nuxt/hackernews](https://github.com/nuxt/hackernews) at
`8b4413eb4388c3e0ac31cd53aa339084b604a9bd` (MIT), pre-registered in [../../proof/PREREG.md](../../proof/PREREG.md).

- `flow.json`: the 21 pre-registered states; the page clock runs from 2 March 2026 12:00 UTC.
- `build-original.sh`, `start-original.sh`, `build-port.sh`, `start-port.sh`, `reset.sh`: build and start both sides through the
  rig of the API proof, [examples/api-nuxt2-to-nuxt3/rig](../../../../examples/api-nuxt2-to-nuxt3/rig/rig.sh) (Docker), with its
  offline Hacker News API and the servers' fixed clock. The port's source is
  [examples/api-nuxt2-to-nuxt3/port](../../../../examples/api-nuxt2-to-nuxt3/port/).
- `web-proof.json`: both viewports, the console check, and `news`, `item` and `user` loaded again without JavaScript.
- `gate.sh`: the whole proof on one machine. `mutants.sh`: the pre-registered page defects, one at a time, with a control row.

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/nuxt2-to-nuxt3/examples/hackernews/gate.sh /tmp/hn-work
```

Results and their runs: [../../proof/README.md](../../proof/README.md).
