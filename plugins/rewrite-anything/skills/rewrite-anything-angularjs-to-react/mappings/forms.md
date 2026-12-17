---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/editor/editor.html
---
# Forms and events

`ng-model` two-way binding and AngularJS event directives to controlled React inputs.

| id | AngularJS | React | Why |
|---|---|---|---|
| forms.01 | `ng-model="$ctrl.formData.email"` | `value` + `onChange` on state | `ng-model` creates the object path on first input; start from the same empty object so the payload matches. |
| forms.02 | `<form ng-submit="fn()">` | `<form onSubmit={(e) => { e.preventDefault(); fn(); }}>` | |
| forms.03 | `<fieldset ng-disabled="busy">` | `<fieldset disabled={busy}>` | Disabling the fieldset disables every control inside. |
| forms.04 | `ng-keyup="$event.keyCode == 13 && add()"` | `onKeyUp={(e) => e.key === 'Enter' && add()}` | Keep keyup, not keydown or submit: the order of events decides whether the form is submitted too. Prove it with a flow that types with `keys` and presses Enter. |
| forms.05 | `ng-click` on a non-button (`<li>`, `<i>`) | `onClick` on the same element | Keep the element: the class and the tree depend on it. |
| forms.06 | Server errors `{ errors: { field: [msg] } }` shown with `ng-repeat="(field, errors) in errors"` | `Object.entries(errors)` | One line per message, field name first: `email can't be blank`. |
| forms.07 | A button `type="button"` with `ng-click` inside a form | The same `type="button"` | A plain `<button>` in a form submits it on Enter. |
| forms.08 | What `ng-model` writes: text and textareas trimmed (`ng-trim`), a password kept as typed, an `input[type=email]` that fails AngularJS's e-mail check written as `undefined` | Keep what is shown and what the model gets apart (`modelValue` in the example's `format.ts`) | The request body is the model, not the field: an untrimmed value or an invalid e-mail sent as text is a different request. |
