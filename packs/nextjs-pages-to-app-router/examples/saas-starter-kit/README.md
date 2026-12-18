# Example: Next.js Pages to App Router (saas-starter-kit)

A App Router port of a Next.js Pages app, checked with `rwa web compare` in the same browser. Pack: [packs/nextjs-pages-to-app-router](../..).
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
RWA=$PWD/dist/src/cli.js packs/nextjs-pages-to-app-router/examples/saas-starter-kit/gate.sh /tmp/saas-starter-kit-work
```

`node scripts/web-proof/check.mjs packs/nextjs-pages-to-app-router/examples/saas-starter-kit` validates the folder; `failOn` in `web-proof.json` is `none`
until every state passes, then set it to `any`.
