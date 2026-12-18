# Proof

The AngularJS RealWorld application, pre-registered in [PREREG.md](PREREG.md), and its Angular 22 port in
[../examples/conduit/](../examples/conduit/). Two hosted runs on GitHub runners, both dispatched on the pull request branch, so
neither is a ledger entry: the first complete run, [results/first-run.proof-report.v0.json](results/first-run.proof-report.v0.json)
(web-proof.yml run 50211085549, [meta](results/first-run.proof-meta.json)), and the run of the final port after PORT-LOG entry 18,
[results/fixed-run.proof-report.v0.json](results/fixed-run.proof-report.v0.json) (run 50215356768,
[meta](results/fixed-run.proof-meta.json)). `rwa report validate` accepts both. The pack stays experimental until the hosted run from `main` is in the ledger.

## Result

| | |
|---|---|
| States | 19, at `desktop-1280` and `galaxy-a22-5g`: 38 results |
| First complete run | **38 of 38 pass** structure, replica and console, no waiver (run 50211085549) |
| Final port (after entry 18) | **38 of 38 pass**, same checks (run 50215356768) |
| Noise floor | the original against its second capture: 0 px in all 38, so the replica budget is 0 px |
| Stack | Angular 22.3.4, @angular/build 22.3.2, TypeScript 6.0.3, Chrome 158, node 22.23.5, ubuntu runner image 20261129 |
| Fixes after the first run | one, for behaviour no state shows (PORT-LOG entry 18); no state changed result |
| Planted defects | 14 of 18 caught, control clean, on the final port (run 50215362640); the same 14 on the first port (run 50213320435). See [DEFECTS.md](DEFECTS.md) |

The port was written whole from the original's source and the rules of this pack before any capture of it, with the
`angularjs-to-react` port read for the original's DOM quirks and its form helpers (PREREG amendment of 18 December); the first run
measures that, not the rules alone. After it, one behaviour bug the flow cannot see was fixed (PORT-LOG entry 18: favourites and
follows as `model()`s) and both runs were made again.

## Not covered

- Everything listed under "Not compared" in [PREREG.md](PREREG.md): scrolling, hover and focus, animations, the screens between a
  navigation and its settled page (the digest's and the router's timing: the port draws the header before the `app` state's
  resolve, the original after), deleting, following, the signed-in favourite toggle, saving settings, publishing a valid article,
  sign-out, the 401 reload, the real API, other browsers, server rendering, Angular versions other than 22.
- `href` values: the element tree does not hold them (the New Article link is `#/editor` in the port, `#/editor/` in the original).
- The document title: set by the port's `TitleStrategy` as the original set it, but no check reads it.
- What the original does not use: `ngRoute`, `ng-controller` with `$scope`, custom filters, factories, `$timeout`, one-way `<`
  bindings, `ng-if`, a modal. A second application should bring them (card `pack.28`).
