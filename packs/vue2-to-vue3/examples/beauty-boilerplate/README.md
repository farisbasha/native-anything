# Real World Vue.js Boilerplate: Vue 2.6 to Vue 3.5

The web proof of the `vue2-to-vue3` pack. Pre-registration: [../../proof/PREREG.md](../../proof/PREREG.md); results:
[../../proof/README.md](../../proof/README.md).

| File | What it is |
|---|---|
| `build-original.sh` | clones zmts/beauty-vuejs-boilerplate at `a6f8b7a0`, builds it with its lockfile, Vue CLI 4 and node-sass under node 14 (both fetched and checked by sha256), API address from `WEB_PROOF_API` |
| `port/` | the Vue 3 port: `<script setup>`, Pinia, Vue Router 4, Vite, Sass. Templates and `<style>` blocks are the original's, changed only where a rule says (each change names its rule id in a comment) |
| `build-port.sh` | `npm ci` and `vite build` in `port/`, API address from `WEB_PROOF_API` |
| `offline/` | local copies of the two Google Fonts stylesheets and the Material Icons font; `apply.sh` points both built apps at them |
| `mock-api/` | offline stand-in for supra-api-nodejs with invented data |
| `flow.json` | 21 states, page clock starting 2 March 2026 09:00 UTC and running (PREREG amendment of 17 December) |
| `gate.sh` | the whole proof on this machine |
| `mutants.sh` | the 16 pre-registered defects and a control, one at a time |

## Reproduce

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/vue2-to-vue3/examples/beauty-boilerplate/gate.sh /tmp/vue2-work
(cd packs/vue2-to-vue3/examples/beauty-boilerplate/port && npm ci)
RWA=$PWD/dist/src/cli.js packs/vue2-to-vue3/examples/beauty-boilerplate/mutants.sh /tmp/vue2-work desktop-1280
```

Needs node 22, git, curl, Chrome (`CHROME_BIN`; a path without spaces, or a wrapper script that `exec`s Chrome). On Apple
silicon the original's build runs node 14 for x64 under Rosetta (node-sass 4.14.1 has no arm64 binding).
