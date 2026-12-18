# RealWorld (Conduit): AngularJS 1.5 to Angular 22

The AngularJS RealWorld application ([gothinkster/angularjs-realworld-example-app](https://github.com/gothinkster/angularjs-realworld-example-app),
MIT, pinned at `08755ca543e13cb26bc7086d0596ad58567a6f78`) and its port to Angular 22 in [port/](port/): standalone components,
signals, the Router with hash addresses, resolvers and guards, `HttpClient` with a functional interceptor, template-driven forms.
Pre-registration: [../../proof/PREREG.md](../../proof/PREREG.md). Results and what is not covered: [../../proof/README.md](../../proof/README.md).

| File | What |
|---|---|
| `build-original.sh` | clones the original at its pin and runs its own gulp build (node 10 for gulp 3), with the two replaced lines named in the script |
| `build-port.sh` | `npm ci` and `ng build` of the port, the API address baked in with `--define` |
| `flow.json` | the 19 states |
| `mock-api/` | the offline Conduit API both sides read |
| `gate.sh` | the whole proof on one machine: build both, capture both twice per viewport, judge |
| `mutants.sh` | the planted defects, one at a time, judged like the port |

Reproduce: `npm ci && npm run build` in the repository, then `RWA=$PWD/dist/src/cli.js packs/angularjs-to-angular/examples/conduit/gate.sh <workdir>`
(needs node 22, git, curl and Chrome in `CHROME_BIN`; linux-x64 or macOS). The proof that counts is the hosted run
(`gh workflow run web-proof.yml -f pair=angularjs-to-angular-conduit`).
