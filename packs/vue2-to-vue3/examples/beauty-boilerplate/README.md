# Real World Vue.js Boilerplate: Vue 2.6 to Vue 3.5

The web proof of the `vue2-to-vue3` pack. Pre-registration: [../../proof/PREREG.md](../../proof/PREREG.md).

| File | What it is |
|---|---|
| `build-original.sh` | clones zmts/beauty-vuejs-boilerplate at `a6f8b7a0`, builds it with its lockfile, Vue CLI 4 and node-sass under node 14 (both fetched and checked by sha256), API address from `WEB_PROOF_API` |
| `build-port.sh` | builds the Vue 3 port in `port/` (not written yet) |
| `offline/` | local copies of the two Google Fonts stylesheets and the Material Icons font; `apply.sh` points both built apps at them |
| `mock-api/` | offline stand-in for supra-api-nodejs with invented data |
| `flow.json` | 21 states, frozen clock (2 March 2026) |
| `gate.sh` | the whole proof on this machine |

## Reproduce

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/vue2-to-vue3/examples/beauty-boilerplate/gate.sh /tmp/vue2-work
```

Needs node 22, git, curl, Chrome (`CHROME_BIN`). On Apple silicon the original's build runs node 14 for x64 under Rosetta
(node-sass 4.14.1 has no arm64 binding).
