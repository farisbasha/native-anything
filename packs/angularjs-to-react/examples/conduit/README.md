# Conduit: AngularJS 1.5 to React 19 (web proof folder)

The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md); `web-proof.json` is its manifest. Pack:
[packs/angularjs-to-react](../..). Pre-registration (written before the port): [PREREG.md](PREREG.md). Results, seeded defects and
limits: [proof/README.md](../../proof/README.md).

| File | Who runs it | What |
|---|---|---|
| `web-proof.json` | the workflow | id, pack, viewports, flow, port folder, build scripts, mock API, console check |
| `build-original.sh` | judge job | clones the AngularJS app at its pinned commit, replaces two lines (API address, dead stylesheet host), builds it with its own `gulp build` on node 10 |
| `package-lock.original.json` | `build-original.sh` | the lockfile the original lacks (AngularJS 1.5.11, see PREREG) |
| `assets/main.css` | both builds | the original's stylesheet as the web archive kept it (its host is gone) |
| `build-port.sh` | unprivileged job (no token) | builds `port/`; the only step that runs the port's npm scripts |
| `flow.json` | both capture steps | the 18 states, most of them reached by typing, submitting, pressing Enter or clicking |
| `mock-api/` | both capture steps | the offline Conduit API; refuses bad input with the API's 422 errors, needs the token for the visitor's data |
| `gate.sh` | you | all of the above in order, then the summary |
| `mutants.sh` | you | seeds defects into a copy of the port and checks each is reported |
| `port/` | built, never run on the judge | the React port (React 19, React Router 7 with hash addresses, Vite) |

## What is compared

The AngularJS RealWorld application (MIT, commit `08755ca543e13cb26bc7086d0596ad58567a6f78`, AngularJS 1.5.11, ui-router 0.4) against
its React port at a phone (384 x 762, touch) and a desktop (1280 x 900) viewport, 18 states each. Each state passes only when the
structure check, the replica check at the original's own noise floor and the console check all pass it.

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/angularjs-to-react/examples/conduit/gate.sh /tmp/conduit-ngjs
RWA=$PWD/dist/src/cli.js packs/angularjs-to-react/examples/conduit/mutants.sh /tmp/conduit-ngjs
```

Needs node 22, npm, git, curl, Chrome (`CHROME_BIN`), and linux-x64 or macOS (the original's gulp 3 build runs on node 10, which has
no arm64 build; on Apple silicon it runs through Rosetta). The hosted proof:
`gh workflow run web-proof.yml -f pair=angularjs-to-react-conduit`.
