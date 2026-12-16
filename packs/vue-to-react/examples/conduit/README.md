# Conduit: Vue 3 to React 19 (web proof folder)

The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md); `web-proof.json` is its manifest.

| File | Who runs it | What |
|---|---|---|
| `web-proof.json` | the workflow | id, pack, viewports, flow, port folder, build scripts, mock API |
| `build-original.sh` | judge job | clones the Vue original at its pinned commit and builds it |
| `build-port.sh` | unprivileged job (no token) | builds `react-conduit/`; the only step that runs the port's npm scripts |
| `flow.json` | both capture steps | the 11 states |
| `mock-api/` | both capture steps | the offline API both apps read |
| `gate.sh` | you, on a Linux box | all of the above in order, then the summary |
| `mutants.sh` | you | seeds defects into a copy of the port and checks each is reported |
| `react-conduit/` | built, never run on the judge | the port |

Results of the proof: [proof/README.md](../../proof/README.md).
