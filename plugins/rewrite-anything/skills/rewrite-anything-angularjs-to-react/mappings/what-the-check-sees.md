---
when: phase=port|prove|fix, mode=web
level: should
check: review
evidence: packs/angularjs-to-react/proof/README.md
---
# What the check sees

Added while porting the AngularJS RealWorld application ([PREREG](../examples/conduit/PREREG.md)). Each row was read from the DOM
the built original renders (1.5.11, in all 18 states of the flow) and written into the port before the first run; that run passed
36 of 36 at 0 px, so no row was needed as a fix. The seeded defects in the [proof](../proof/README.md) say which of them a check
would have reported if it had been missed.

| id | AngularJS output | What the port must do | Why |
|---|---|---|---|
| check.01 | `ng-show`/`ng-hide` add the class `ng-hide`; AngularJS injects `.ng-hide:not(.ng-hide-animate){display:none !important}` at start-up (angular.js, last line) | Put the same rule in `index.html` and toggle the class | The stylesheet of the app does not have it: without the rule every hidden node shows. |
| check.02 | Bare text transcluded into a component (`<favorite-btn>{{count}}</favorite-btn>`) is wrapped in `<span class="ng-scope">` by 1.5 | Render that `<span>` | An extra inline box; the text and the tree depth follow it. |
| check.03 | `show-authed` sets an inline `display: inherit` or `display: none` | The same inline style, not a class and not a removal | The element stays in the tree in both cases. |
| check.04 | A template's whitespace is kept: `\n` and indentation around and inside elements become text nodes | Write the same strings, `{'\n          Home\n        '}` | Whitespace between inline elements is a visible gap. |
| check.05 | `&nbsp;` in a template is the character U+00A0 | `' '` in the string, written as the escape | A plain space collapses against the icon before it. |
| check.06 | `ui-sref` writes `href="#/path"` | `href={'#' + path}` on a plain anchor | The link's address is part of the tree. |
| check.07 | A bug of the original that shows (`<list-errors from="...">` binds nothing, so the comment form never shows its errors) | Keep it, with a comment naming it | The check compares with the original, not with what was meant. Fix it after the proof, as a change of its own. |
| check.08 | An unknown-element host (`<article-list>`, `<ng-transclude>`, `<comment>`) | Render the same custom element | Inline boxes; dropping one moves its children up a level. |
| check.09 | Text left in a `<textarea>` | Nothing to port: decide a state with typed text by its pixels too | The structure check did not see a textarea's value (seeded defect `comment-box-kept`: structure passed, both pixel checks failed). Inputs were not measured. |

## Not covered

Hover, focus and animations; the digest's timing (a page that renders before its data in one and after it in the other shows
the same final screen); the console beyond errors.
