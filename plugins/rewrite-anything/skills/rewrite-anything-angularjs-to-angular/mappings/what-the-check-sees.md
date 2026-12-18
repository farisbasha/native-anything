---
when: phase=port|prove|fix, mode=web
level: should
check: review
evidence: packs/angularjs-to-angular/proof/PORT-LOG.md
---
# What the check sees

How the DOM of AngularJS 1.5 and of Angular 22 differ when the templates look alike. The AngularJS side of each row was
first taken from the `angularjs-to-react` pack and then read in angular.js 1.5.11 (PORT-LOG, "What I read"); the Angular side in
@angular/compiler and @angular/core 22.3.4. The planted defects corrected check.01 and check.02; check.01 rests on the compiler
source alone (its defect was missed), check.04's `li` detail was not checked by a run.

| id | AngularJS output | What the port must do | Why |
|---|---|---|---|
| check.01 | A template's whitespace is kept: newlines and indentation between elements are text nodes | `"preserveWhitespaces": true` in `angularCompilerOptions` | The Angular compiler drops whitespace-only text by default. Between inline elements the loss is a visible gap unless other whitespace stands at the same place (projected content that starts with a newline hides it: defect whitespace-removed); set it once for the whole app, not per component. |
| check.02 | `&nbsp;` is U+00A0 | Keep `&nbsp;` in the template | It is not in the compiler's whitespace set, so it survives. A plain space in its place draws the same gap next to an icon (defect nbsp-dropped missed); it differs where it meets other whitespace or a line break, and dropping it entirely shows. |
| check.03 | `ng-show`/`ng-hide` add the class `ng-hide`; AngularJS injects `.ng-hide:not(.ng-hide-animate){display:none !important}` at start-up | Put that rule in `index.html` and bind the class | The app's stylesheet does not have it. |
| check.04 | `show-authed` sets an inline `display: inherit` or `none` | The same inline style from the directive | `inherit` is not the element's own display: an `li` takes its list's `block`. |
| check.05 | `<div ui-view>` holds the state's template | Give routed components the selector `div[ui-view]` | The router creates the host from the selector, attributes included; the wrapper is the same block box. The empty `<router-outlet>` before it draws nothing. |
| check.06 | HTML comments in a template stay in the DOM | Nothing: Angular drops them | Comments draw nothing; the text nodes around them still need check.01. |
| check.07 | A bug of the original that shows (`<list-errors from="...">` binds nothing) | Keep it, with a comment naming it | The check compares with the original. Fix it after the proof, as its own change. |
| check.08 | A `<textarea>`'s text | Decide a state with typed text by its pixels too | The structure check does not read a textarea's value (`angularjs-to-react`, defect comment-box-kept). |
