---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/editor/editor.html
---
# Forms and events

`ng-model` and the AngularJS event directives to template-driven forms (`FormsModule`), the closest match. Reactive forms fit
better when a form is rebuilt anyway; the payload rules below hold for both.

| id | AngularJS | Angular | Why |
|---|---|---|---|
| forms.01 | `ng-model="$ctrl.formData.email"` in a `<form>` | `[ngModel]` + `(ngModelChange)`, with a `name` | Inside a form, `ngModel` without `name` (or `[ngModelOptions]="{ standalone: true }"`) throws at start-up. |
| forms.02 | What `ng-model` writes: text, e-mail and textareas trimmed (`ng-trim`), a password as typed, an e-mail that fails the check written as `undefined` | Keep what the field shows and what the model gets apart, as `ngModelValue` in the example does | `ngModel` writes the raw text: an untrimmed value is a different request. |
| forms.03 | `ng-model` creates the object on the first keystroke | Start from `undefined` and add each key when its field changes | A form nobody typed in sends `{ user: undefined }`; only typed fields are keys. |
| forms.04 | `<form ng-submit="fn()">` | `<form (ngSubmit)="fn()">` | |
| forms.05 | A form without `novalidate` | Add `ngNativeValidate` | `FormsModule` adds `novalidate` to every form, which turns off the browser's own checks (an `input[type=email]`) that ran in the original. |
| forms.06 | `<fieldset ng-disabled="busy">` | `<fieldset [disabled]="busy()">` | Disables every control inside. |
| forms.07 | `ng-keyup="$event.keyCode == 13 && add()"` | `(keyup.enter)="add()"` | Keep keyup: on keydown the form could submit first. Prove it with `keys` and `press` in the flow. |
| forms.08 | `<a href="" ng-click="fn()">` | `<a href="" (click)="fn(); $event.preventDefault()">` | AngularJS's `a` directive cancels a click on an empty href (angular.js 1.5.11, line 22193); Angular has no such directive, and an empty href points at the page itself. The port's handlers cancel it; the uncancelled case was not run. |
| forms.09 | Server errors `{ errors: { field: [msg] } }` with `ng-repeat="(field, errors) in errors"` | `@for` over `Object.entries(errors)` | One line per message, field name first, in the API's order (components.16). |
| forms.10 | A `<button type="button" ng-click>` in a form | The same `type="button"` | A plain `<button>` submits the form. |
