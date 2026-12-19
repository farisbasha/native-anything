# Example: Ember to React (api-docs)

A React port of a Ember app, checked with `rwa web compare` in the same browser. Pack: [packs/ember-to-react](../..).
The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md).

Status: **not run yet.** TODO(proof): replace this paragraph with the numbers of your first run and say where it ran (your
machine, or the hosted workflow). Never write a number that is not in the proof report.

| Viewport | States | Structure | Replica (budget from the noise floor) |
|---|---|---|---|
| TODO(proof) | TODO(proof) | TODO(proof) | TODO(proof) |

## What is compared

TODO(proof): the states of `flow.json` and why these. The original: licence, pinned commit, what it needs (an API? a mock?).

## How the port was made

TODO(proof): what you kept, what you rewrote, what the first run found and how you fixed it.

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/ember-to-react/examples/api-docs/gate.sh /tmp/api-docs-work
```

`node scripts/web-proof/check.mjs packs/ember-to-react/examples/api-docs` validates the folder; `failOn` in `web-proof.json` is `none`
until every state passes, then set it to `any`.
