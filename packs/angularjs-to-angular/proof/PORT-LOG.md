# Port log: angularjs-to-angular

Written during the port of the AngularJS RealWorld application ([PREREG](PREREG.md)), from 18 December 2026. Entries are in the
order they happened. Entries 1 to 3 came while writing the pre-registration; 4 to 11 while writing the rules and the port, before
any capture of the port.

## What I read

- This repository: LANE-RULES, harness/contrib (pack, pack steps 1 to 6, pack-web, pull-request), docs/web-proofs.md,
  docs/packs/WRITING-A-PACK.md, packs/angularjs-to-react (PREREG, mappings, checklists, PORT-LOG, DEFECTS, the conduit rig and
  `mutants.sh`; its React port only for what it learned about the original's DOM: `Buttons.tsx`, `ArticleActions.tsx`,
  `ListErrors.tsx`, `ArticleList.tsx`, `format.ts`, `Link.tsx`; the port's `forms.ts` follows `format.ts`: the same
  e-mail check of angular.js 1.5.11 and the same marked renderer), src/modes/app/drivers/web/capture.ts (settle, keys) and page-script.ts
  (what the element tree holds).
- The original at 08755ca5: every file under `src/` (65 files) and `package.json`.
- angular.js 1.5.11 (`npm pack angular@1.5.11`), read after the first run to check what the rules cite: the wrapping of top-level
  text in a `<span>` when compiling (`NOT_EMPTY`, line 8626), the injected `.ng-hide:not(.ng-hide-animate)` rule (last line),
  `forEachSorted(params` in `$httpParamSerializer` (10780), `EMAIL_REGEXP` (23212), `ng-trim` (24466) and the `a` directive that
  cancels a click on an empty href (22193). Before that, these facts came from the `angularjs-to-react` pack.
- Angular 22.3.4 packages, in `node_modules` of the port: `@angular/compiler` (the `preserveWhitespaces` default, `WS_CHARS`),
  `@angular/common` (`KeyValuePipe`, `defaultComparator`), `@angular/forms` (the `novalidate` directive's selector, `NgForm`,
  the `name` error of `ngModel`), `@angular/core` (`bootstrapApplication` and zoneless change detection,
  `extractAttrsAndClassesFromSelector`, `HostAttributeToken`), `@angular/router` (`RedirectCommand`), `@angular/build`
  (`normalize-optimization.js`). `npm view` for the peer ranges of 22.3.

## Log

1. The original, its lockfile (angular 1.5.11), the web archive's stylesheet and the offline mock are already proven clean by
   `angularjs-to-react`; copied unchanged (the mock's comment line names both packs). Evidence: `packs/angularjs-to-react/examples/conduit/`.
2. The React proof's defect `otherwise-missing` was missed because the profile route took the one-segment unknown address. An
   Angular profile `matcher` takes it too, so the flow gets `unknown-route-deep` (`/#/no/such/page`). Evidence: angularjs-to-react DEFECTS.md.
3. Angular 22.3 needs TypeScript `>=6.0 <6.1` and node `^22.22.3 || ^24.15.0`; taken from `npm view`, not from the React port.
4. The Angular compiler drops whitespace-only text unless `preserveWhitespaces` is set (`preserveWhitespaces ?? false` in
   `@angular/compiler`); AngularJS templates keep it. Set it in `angularCompilerOptions`. `&nbsp;` is outside `WS_CHARS`, so it stays.
5. `KeyValuePipe` sorts by `defaultComparator` unless the compare function is `null` (`if (compareFn)` in `@angular/common`);
   `ng-repeat` over an object keeps the API's order. The error list uses `Object.entries`.
6. `FormsModule` puts `novalidate` on every `form:not([ngNoForm]):not([ngNativeValidate])`; the original's forms validate natively.
   The port's forms carry `ngNativeValidate`, and `NgForm` still applies to them.
7. `bootstrapApplication` provides zoneless change detection in 22 (`provideZonelessChangeDetectionInternal()` in `@angular/core`):
   there is no digest after a request. Every field a template reads is a signal; the shared article object of the favourite
   button is redrawn with `markForCheck`.
8. A component created by the router gets the attributes of its selector (`extractAttrsAndClassesFromSelector` when there is no
   host node). Routed components use `div[ui-view]`, which rebuilds ui-router's `<div ui-view>` wrapper.
9. The application builder inlines Google Fonts and critical CSS by default (`normalizeOptimization(true)`), which would rewrite the
   original's `<link>` tags; both are off in `angular.json`.
10. ui-sref-active follows the state; `routerLinkActive` follows the address prefix, so `/` would be active everywhere. Every
    `routerLinkActive` matches exactly.
11. `<a href="">` with `ng-click`: AngularJS cancels the empty link; in Angular it reloads the page. The handlers call
    `preventDefault()`.
12. ui-router writes the New Article link as `#/editor/` (the empty `:slug` keeps its slash); `routerLink` writes `#/editor`.
    The element tree does not hold `href` and both addresses open the editor, so it was left. Evidence: page-script.ts.
13. The header and footer are drawn by the root component at once; in the original they appear only after the `app` state's
    resolve. Only the first frames differ (not compared).
14. First complete run, hosted (web-proof.yml run 50211085549, from the pull request branch, Chrome 158 on ubuntu): 38 of 38
    results pass structure, replica and console; noise floor 0 px in all 38. Every capture of the original and the port was
    looked at for the signed-in, editor and error states: each shows what PREREG.md says. Nothing fixed after it.
15. Defect `whitespace-removed` passed every check. The compiled template has no text node between the icon and `<ng-transclude>`
    (built and read), yet the gap is drawn: the projected span begins with the parent template's newline and indentation. So
    `check.01` was too broad; it now says where lost whitespace shows. Evidence: web-mutants run 50213320435, DEFECTS.md.
16. Defect `nbsp-dropped` (a plain space for `&nbsp;`) passed every check: next to the icon there is no whitespace to collapse with,
    so both draw the same gap. `check.02` said a plain space collapses; corrected. Evidence: the same run.
17. Defect `plain-field-not-signal` was caught: the tags stayed undrawn with two plain fields. `state.01` holds; its wording now
    says the field is drawn only if something else schedules change detection later, which is luck, not a design.

18. Checking every rule's "why" against the installed sources before the merge: Angular 22 makes components OnPush unless they
    ask for `Eager` (`getJitChangeDetectionDefaultForVersion` in `@angular/compiler`, `onPush: changeDetection !== Eager` in
    `@angular/core`). So the favourite and follow buttons' mutation plus `markForCheck` (entry 7) would not redraw the article
    page's other `<article-actions>`: a behaviour bug the flow cannot see (no state toggles a favourite signed in). Fixed in the
    port: `article` and `user` are `model()`s up to a `linkedSignal` owned by the page. `components.04` and `state.01` rewritten.
    Changed from reading the source; no state toggles a favourite or a follow, so no run exercised the new code path.
    The proof and the defects ran again on the fixed port (entry 20).
19. `[src]` with `undefined` writes `src=""`, not `src="undefined"` (`ɵɵsanitizeUrl` and `renderStringify` in `@angular/core`):
    `components.21` said otherwise and is corrected; what an empty `src` draws was not compared.
20. Timeline: the port and its first run (entry 14) and the defect run were made while the pre-registration pull request (#539)
    was open; its PREREG.md commit comes before every port file and did not change. After entry 18 the hosted proof and the
    defects were run again on the fixed port: 38 of 38 again (run 50215356768) and the same 14 of 18 defects (run 50215362640).

## Turned into rules

- pre-port.05: from entry 2
- check.01: from entry 4
- check.02: from entry 4
- components.15: from entry 4
- components.16: from entry 5
- forms.09: from entry 5
- forms.05: from entry 6
- state.01: from entry 7
- components.04: from entry 7
- check.05: from entry 8
- pre-port.06: from entry 9
- routing.10: from entry 10
- forms.08: from entry 11
- check.01: from entry 15 (corrected)
- check.02: from entry 16 (corrected)
- state.01: from entries 17 and 18
- components.04: from entry 18 (corrected)
- components.21: from entry 19 (corrected)

## Not turned into rules

- Entry 1: a choice of this proof, not of the pair.
- Entry 3: versions change with every major; the pack's `tested_versions` carry them.
- Entries 12 and 13: invisible to every check (no `href` in the tree, first frames not compared); listed under "Not covered".
- Entry 14: a result, not a rule.
