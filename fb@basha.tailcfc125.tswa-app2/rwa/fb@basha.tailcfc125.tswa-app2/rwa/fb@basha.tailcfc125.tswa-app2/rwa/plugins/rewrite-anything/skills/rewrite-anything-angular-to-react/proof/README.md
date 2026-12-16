# Proof

**There is no proof for this pack.** No Angular app has been ported with it and measured. The status stays `experimental`.

## What would make it verified

1. Build the Angular RealWorld app (pinned in [../examples/README.md](../examples/README.md)) against the local mock API of the
   [vue-to-react example](../../vue-to-react/examples/conduit), so the data is the same on every run.
2. Port it to React with the mappings, one route at a time.
3. Capture both sides at a phone and a desktop viewport with `rwa web capture`, then run `rwa web compare --pixel` and
   `rwa web compare` with noise floors. Report the per-state results honestly, including failing states.
4. Copy [../../vue-to-react/examples/conduit/gate.sh](../../vue-to-react/examples/conduit/gate.sh) and adapt it for the pair, and
   dispatch the [web-proof workflow](../../../.github/workflows/web-proof.yml) so the result is reproduced in CI.

The open call for contributors is in [docs/web-to-web.md](../../../docs/web-to-web.md#contributing-a-pair).
