---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/ryan-roemer/backbone-testing/blob/b0a43817638dd94ae665d6e0bd78f329db07cd74/notes-rest/app/js/app/views/note.js
---
# Events

`events` hashes are delegated jQuery handlers on the view's element; `listenTo`, `on` and `trigger` connect views through
Backbone events. Written before the port from the Backbone 1.1.2 documentation (https://backbonejs.org/#View-delegateEvents,
https://backbonejs.org/#Events-listenTo), the jQuery documentation (https://api.jquery.com/focusout/) and the pinned sample.

| id | Backbone | React | Why |
|---|---|---|---|
| events.01 | `"click .note-edit": fn` in `events` | `onClick` on that element | Delegation also covers rows added later; a handler per rendered row does the same in React. |
| events.02 | A click handler that `return false` on `<a href="#">` | `event.preventDefault()` (and `stopPropagation()` if a parent listens) | `return false` in jQuery does both. Without it the link sets the address to `#`, the router runs the `""` route and the page switches to the list. |
| events.03 | `"keypress #note-new-input"` with `ev.which === 13` | `onKeyDown` with `event.key === 'Enter'` | React still supports `onKeyPress`, but keypress is deprecated; Enter fires both. Prove it with a flow that types with `keys` and `press`. |
| events.04 | `"keypress .search-query"`, `"keyup ..."`, `"change ..."` all to one filter function that compares with the last query | `onChange` (React's `input` event) with the value in state | keypress runs before the value changes and keyup after; the visible result is the value after each key. A paste with the mouse also fires `input`, so the port filters in a case where the original waits for `change`: *docs only*, not in the flow. |
| events.05 | `"blur #note-form-edit"`, a delegated `blur` with a selector | `onBlur` on the form | jQuery turns a delegated blur into `focusout`, which bubbles: leaving either field saves. React's `onBlur` bubbles the same way. In the flow, move the focus with a real key (`press: Tab`): a script's `element.blur()` did not run the original's handler (PREREG). |
| events.06 | `"submit form": function () { return false; }` | `onSubmit={(e) => e.preventDefault()}` | Enter in a single-field form submits it and reloads the page. |
| events.07 | `listenTo(model, "change", this.render)` | The model is state; rendering follows from `setState` | Re-render is not a step to port, but each place that changes the model must change the state. |
| events.08 | `listenTo(model, "change", function () { this.render().model.save(); })` | Save in the same handler that sets the new values, and only when a value changed | `set` fires `change` only when an attribute differs: an unchanged form sends no PUT. |
| events.09 | Custom events between views (`nav.trigger("nav:edit")`, `this.on("update:edit")`) | Callbacks passed as props, or a state both components read | Map every trigger to the state change its listeners make; a trigger nobody listens to (`nav:update:delete`) does nothing. |
| events.10 | `confirm("Delete note?")` before an action | `window.confirm` with the same text, before the same action | The capture accepts every dialog and records its text; it does not compare it. |
