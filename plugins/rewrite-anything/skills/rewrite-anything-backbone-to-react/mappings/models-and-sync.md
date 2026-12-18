---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/ryan-roemer/backbone-testing/blob/b0a43817638dd94ae665d6e0bd78f329db07cd74/notes-rest/app/js/app-rest/collections/notes.js
---
# Models, collections and sync

`Backbone.sync` turns `fetch`, `create`, `save` and `destroy` into REST calls with JSON bodies. Written before the port from the
Backbone 1.1.2 documentation (https://backbonejs.org/#Sync, https://backbonejs.org/#Collection-create,
https://backbonejs.org/#Model-destroy) and the pinned sample.

| id | Backbone | React | Why |
|---|---|---|---|
| sync.01 | `collection.fetch({ reset: true })` with `url: "/api/notes"` | `fetch(url)` in an effect on mount, the array into state | `reset` replaces the whole list; listeners of `reset` (sorting, rendering) run once. |
| sync.02 | Model `defaults: function () { return { text: "...", createdAt: new Date() }; }` | Build the same object when creating, at the moment of creation | Backbone sends the defaults in the POST body; the server stores them. `new Date()` serialises as an ISO string. |
| sync.03 | `collection.create(attrs, { success })` without `wait: true` | POST with `Content-Type: application/json`, then add the row when the server answers, with the server's id | Backbone adds the model at once, but this kind of view adds the row only in `success`: copy when the row appears, not when the model does. |
| sync.04 | `model.save()` after `set` | PUT `url/<id>` with the model's full JSON (every attribute the server sent, `_id`, `__v`, `id` included) | `save` sends all attributes, not only the changed ones. Use the answer as the new state, as Backbone does. |
| sync.05 | `model.destroy()` without `wait: true` | Remove from state at once, then DELETE `url/<id>` | Backbone fires `destroy` before the request ends; the row goes at once. |
| sync.06 | `idAttribute` left at `id` with a server that sends `_id` and a virtual `id` | Key by `id` | A server without the virtual would leave every model new (`isNew`), and `save` would POST: check the shape first. |
| sync.07 | Sorting in a view (`collection.chain().sortBy("createdAt")`) on `reset` only, new rows appended | Sort the list once when it is loaded; append created notes at the end | No `comparator`: the collection itself keeps the server's order, only the first render is sorted. |
| sync.08 | `.trim()` on read field values before `set` or `create` | Trim the same values at the same moment | An untrimmed title creates notes of spaces. |
| sync.09 | A Markdown or HTML library the original vendors, with advisories and no patched release (Showdown 0.3 in the sample) | Render with the original's library and version, then pass its output through a maintained sanitiser (`DOMPurify.sanitize(html)`) before `dangerouslySetInnerHTML`; take a patched version instead when one exists and the proof still passes | Another version or library changes the HTML the proof compares (Showdown 2.1.0, the newest, is still affected and adds heading ids); the sanitiser leaves benign Markdown HTML as it is and removes scripts and event handlers (Notes port log entries 5 and 6). |
