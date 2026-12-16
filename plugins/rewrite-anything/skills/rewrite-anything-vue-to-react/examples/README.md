# Example: Conduit (RealWorld)

The RealWorld "Conduit" app, Vue 3 original by mutoe (MIT, pinned at commit `741c215ef0f674f90fcb03c5493a1b3a3a7f1b03`), ported
to React 19. Eleven routes, vue-router 5 in hash mode, Pinia, Markdown articles. Licences: [LICENSE.md](LICENSE.md).

The original is not copied here. [conduit/build-original.sh](conduit/build-original.sh) clones it at the pinned commit and builds it.

| Path | What |
|---|---|
| [conduit/react-conduit](conduit/react-conduit) | The port: Vite, React 19, react-router 7, Zustand, CSS modules |
| [conduit/mock-api](conduit/mock-api) | Offline, deterministic API that both apps read (fixtures from the original's own test suite) |
| [conduit/flow.json](conduit/flow.json) | The 11 states captured |
| [conduit/web-proof.json](conduit/web-proof.json) | The manifest of the web proof ([docs/web-proofs.md](../../../docs/web-proofs.md)) |
| [conduit/gate.sh](conduit/gate.sh) | Builds both apps, captures them at phone and desktop size, runs the structural and the pixel compare, writes the parity report |

## Reproduce

On a Linux machine with Node 22, pnpm and Chrome (set `CHROME_BIN` if it is not on the path), after `npm ci && npm run build` in
the repository root:

```bash
RWA=$PWD/dist/src/cli.js packs/vue-to-react/examples/conduit/gate.sh /tmp/conduit-work
```

Reports land in `/tmp/conduit-work/out/<device>/` (`structural.json`, `pixel.json`, diff images) and `/tmp/conduit-work/out/parity-report.v0.json`. The same steps run in CI with
the [web-proof workflow](../../../.github/workflows/web-proof.yml).
