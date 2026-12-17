# Port log: angularjs-to-react

Written during the port of the AngularJS RealWorld application ([PREREG](../examples/conduit/PREREG.md)), 17 December 2026. Entries
are in the order they happened; the first five came while preparing the pre-registration, before any port file.

## What I read

- This repository: LANE-RULES, docs/web-proofs.md, docs/packs/WRITING-A-PACK.md, docs/rules/STYLE.md, packs/angular-to-react and
  packs/vue-to-react (SKILL, mappings, the Conduit proof folders and their mutants.sh), src/modes/app/drivers/web/flow.ts and capture.ts.
- The original at 08755ca5: every file under src/ (65 files), gulpfile.js, package.json; then the DOM the built original renders in
  all 18 states of the flow (every element, class, text node and comment, dumped from Chrome).
- AngularJS: the 1.5 to 1.6 migration guide (preAssignBindingsEnabled, hashPrefix), the component and forms guides, and the 1.5.11
  source (node_modules/angular/angular.js (1.5.11)) for EMAIL_REGEXP (line 23212), ng-trim (24466), $httpParamSerializer (10780) and the injected ng-hide style (last line).
- React Router 7.18.8: matchPath and matchRoutes, run on the profile address.

## Log

1. The newest AngularJS the app's range allows (1.8.3) breaks it: the signed-in article page throws "Cannot read properties of
   undefined (reading 'author')" three times and draws empty cards, because 1.6 stopped pre-assigning bindings and two components read
   them in the constructor. Pinned 1.5.11 (inside the range) in a committed lockfile. Evidence: capture console log, PREREG.
2. With 1.5 the addresses are `#/...`; with 1.8 they were `#!/...`. The flow uses the 1.5 form.
3. The original links `//demo.productionready.io/main.css`, which answers 404: the app renders unstyled. Used the web archive's copy
   (two snapshots, identical), committed with its hash. Evidence: curl, CDX listing.
4. gulp 3 does not start on node 12+. The build runs the app's own gulp task on node 10.24.1 (checksum-verified), with the
   dependencies installed by node 22's npm.
5. The editor adds a tag on `ng-keyup` Enter; the capture driver could only set values. Added real key events to the flow driver
   (keys, press, select; #320) and a state that types two tags.
6. The DOM dump shows hidden nodes kept with the class `ng-hide`, which the app's stylesheet does not style: AngularJS injects the
   rule itself. The port puts the same rule in index.html.
7. Bare text transcluded into `<favorite-btn>` is wrapped in `<span class="ng-scope">` by 1.5. The port renders the span.
8. `show-authed` sets an inline `display: inherit|none`; the elements never leave the DOM.
9. `&nbsp;` in the header and the follow button is U+00A0 in the DOM, not a space.
10. The article page's `<list-errors from="...">` binds nothing (the binding is `errors`): the comment form can never show errors.
    Kept, with a comment.
11. `ng-model` trims text and textareas, keeps passwords, writes `undefined` for an invalid e-mail, and creates `formData` keys only
    when a field is typed in. The port keeps what is shown and what is sent apart.
12. `$http` sorts the query keys and drops null and undefined. The port's fetch wrapper does the same.
13. React Router 7 does not match `/@:username` (`matchPath` returns null on 7.18.8). The port uses `/:at` and checks the `@`.
14. The tool that wrote the files turned `\u00a0` and `\u2014` escapes into the characters themselves, in the port and in mutants.sh,
    so one defect's pattern did not match. Rewrote them as escapes; the values are unchanged.
15. First complete run: 36 of 36 at 0 px, no console error. Nothing fixed after it.
16. The first defect run had no control, so a "caught" could have been a broken build. Added an unchanged copy of the port, built and
    judged like the defects: it passes all three checks.
17. Defect `otherwise-missing` passed: the `/:at` route takes the flow's one-segment unknown address and redirects home, so the
    defect changes nothing there. Defect `hidden-node-removed` passed: a hidden node is invisible to every check.
18. Defect `comment-box-kept` passed the structure check and failed both pixel checks: the structure check did not see the textarea's value.

## Turned into rules

- components.05: from entry 1
- pre-port.01: from entries 1 and 2
- routing.01: from entry 2
- pre-port.06: from entry 3
- pre-port.02: from entry 4
- forms.04: from entry 5
- pre-port.04: from entry 5
- check.01: from entry 6
- check.02: from entry 7
- check.03: from entry 8
- check.05: from entry 9
- check.07: from entry 10
- forms.08: from entry 11
- http.07: from entry 12
- routing.11: from entries 13 and 17
- components.13: from entry 17
- check.09: from entry 18
- done-when.05: from entry 16

## Not turned into rules

- Entry 14: a fault of the tool that wrote the files, not of this pair. The values were the same before and after.
- Entry 15: a result, not a rule.
