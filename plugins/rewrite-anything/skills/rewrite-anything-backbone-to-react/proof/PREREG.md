# Pre-registration: backbone-to-react

Written 19 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports)
to choose the states and to check that each one is reached; nothing was ported.

Why this pair: Backbone.js still runs many front ends written between 2011 and 2016. Its building blocks are not components:
`Backbone.View` with an `el`, an `events` hash (delegated jQuery handlers), `render` that writes HTML strings from Underscore
templates, `listenTo` on models and collections, custom events with `trigger`, `Backbone.Router` with hash routes and
`navigate(..., { trigger, replace })`, and models and collections that talk to a REST API through `Backbone.sync` (`fetch`,
`create`, `save`, `destroy`). React renders from state, so every place where a view changes the DOM by hand (`show`, `hide`,
`addClass`, `after`, `remove`) has to become state.

## Application

- Repository: https://github.com/ryan-roemer/backbone-testing (folder `notes-rest/app`)
- Commit: b0a43817638dd94ae665d6e0bd78f329db07cd74
- Licence: MIT, `LICENSE.txt` at that commit (copyright 2013 Ryan Roemer); the README repeats "Released under the MIT License"
  and lists the vendored libraries (Backbone, Underscore, jQuery, Bootstrap, Showdown) with their own MIT or BSD licences.
- What it is and who uses it: "Notes", the sample application of the book *Backbone.js Testing* (Packt, 2013), REST variant
  (about 120 stars, 30 forks). A one-page notes editor: a list of notes with a filter and a new-note field, and one note shown as
  Markdown or edited in a form that saves on blur. Backbone 1.1.2, Underscore 1.6.0, jQuery 2.1.0, Bootstrap 3.1.1, Showdown 0.3.1
  (the same file as the npm package `showdown@0.3.1`), no build step.
- Size: 13 application files, about 600 lines of JavaScript, 3 Underscore templates; 2 routes (`""` and `note/:id/:action`), 6
  views, 1 model, 1 collection, 5 REST calls; 25 states compared. It is a book sample with two routes, smaller than the five
  screens the card asks for; the states make up for it (every handler, every route branch, every REST call is reached).
- Candidates you looked at and why you did not use them:
  - mohnish/money (MIT, about 50 stars): a richer Backbone application (bills, payments, cards, sign-in, profile, a dispatcher
    with `listenTo`), but its templates are `.jst.ejs` compiled by the Rails 4.2 asset pipeline on Ruby 2.3 with MySQL and
    Doorkeeper sessions; building it as it is upstream needs that whole stack. Kept as the second-application candidate.
  - tastejs/todomvc `examples/backbone` (MIT, the entry in `packs/wanted.yaml`): the best-known Backbone code, but its collection
    uses `Backbone.LocalStorage`, so no request reaches a server and `sync` is not exercised; three states (filters) besides the list.
  - ccoenraets/nodecellar, backbone-cellar, backbone-directory and directory-backbone-bootstrap (600 to 1,500 stars): no licence
    file, so they may not be copied.
  - tsevdos/greek-in-tech-site (MIT): read-only list and detail of a JSON file, no form, no write.
  - The `notes` folder of the same repository: the same application on `Backbone.LocalStorage`; `notes-rest` was taken for its
    REST sync.

| Part of Backbone | Where in the original |
|---|---|
| `Backbone.View` with `el` on existing markup (`#notes`, `#note-nav`, `.navbar-search`) and with `tagName`/`className`/`id` function (`tr.notes-item` with the model id as element id) | `views/notes.js`, `views/note-nav.js`, `views/notes-filter.js`, `views/notes-item.js` |
| `events` hash: `click`, `keypress` with `which === 13`, `keypress`/`keyup`/`change` on the filter, delegated `blur` on a form (jQuery `focusout`), `submit` returning `false` | all views |
| Underscore templates `<%= %>` (raw, not escaped), strings in `App.Templates` | `templates/templates.js` |
| `listenTo` model `change` and `destroy`, collection `reset` and a custom `notes:add`; `this.on` and `trigger` of custom events between views (`nav:view`, `nav:update:edit`, `update:view`) | `views/note.js`, `views/note-nav.js`, `views/notes.js` |
| Child views and `remove` (note view with a Markdown child view, list rows) | `views/note.js`, `views/note-view.js` |
| Showing and hiding regions and panes with jQuery `show`/`hide`, `addClass`/`removeClass` of `active` | `views/note.js`, `views/notes.js`, `views/note-nav.js` |
| `Backbone.Router`: `""` and `note/:id/:action`, view reuse for the same id, `navigate("", { trigger: true })` for a missing note, `navigate(loc, { replace: true })` | `routers/router.js` |
| `Backbone.history.start()` only after the first `fetch({ reset: true })` | `app.js` |
| Collection `url`, `fetch`, `create` with `success`, model `save` (PUT) on `change`, `destroy` (DELETE), model `defaults` as a function | `collections/notes.js` (REST), `models/note.js` |
| `confirm()` before a delete | `views/note.js` |
| **Not exercised** | `Backbone.sync` overrides, `parse`, model `validate`, `Backbone.Events` as a mixin outside views, `pushState` history, `collection.where`/`comparator`, nested views with their own routers, Marionette |

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), folder [examples/notes](../examples/notes/).
- The original has no build: [build-original.sh](../examples/notes/build-original.sh) checks out the pin and copies
  `notes-rest/app`. **One line of the checkout changes**: the collection's `url: "/api/notes"` points at the offline mock (the
  original's own server, `notes-rest/server.js`, is Express 3 with MongoDB on the same origin).
- API: [mock-api/server.mjs](../examples/notes/mock-api/server.mjs), an offline stand-in for `notes-rest/server.js` with the routes,
  status codes and shapes read from that file (Mongoose `toJSON` with the virtual `id`, 201 on create, trim and defaults on create,
  PUT that sets only `title` and `text`, DELETE that answers with the removed note), CORS headers, and **our own data**
  ([fixtures.json](../examples/notes/mock-api/fixtures.json), four invented notes whose stored order is not their `createdAt`
  order, so the list's sort is visible). The flow writes (create, edit, delete): [reset.sh](../examples/notes/reset.sh) puts the
  fixtures back before every capture run, and the writing states come last, in a fixed order.
- Clock: frozen at the default, 2 March 2026 (a new note's `createdAt` default comes from it).
- Headless Chrome, phone 384 x 762 (`galaxy-a22-5g`) and desktop 1280 x 900, light, `pageChecks.console` on. No photograph, no
  third-party logo; the fonts are the system fonts and the Bootstrap 3 Glyphicons shipped in the checkout.

## What will be compared

[examples/notes/flow.json](../examples/notes/flow.json), 25 states, 50 results. Every state starts from a fresh page load; the
mock keeps what earlier states of the same run wrote.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| notes | notes | page load | `fetch({ reset: true })`, rows sorted by `createdAt`, the new-note row, the filter |
| notes-filter | notes-filter | `RE` typed with keys in the filter | `keyup` handler, case-insensitive match, rows hidden |
| notes-filter-none | notes-filter-none | `xyz` typed in the filter | every row hidden, the new-note row left |
| note-view | note-view | deep link `#note/<id>/view` | router, Showdown Markdown (heading, ordered list, quote, link), View active |
| note-view-list | note-view-list | deep link to a second note | bullet list, emphasis, strong |
| note-edit | note-edit | deep link `#note/<id>/edit` | edit pane: title field, 15-row textarea, Edit active |
| note-view-to-edit | note-view-to-edit | View, then Edit in the navigation | NoteNav events (`nav:edit`), panes swapped, address replaced |
| note-edit-to-view | note-edit-to-view | Edit, then View in the navigation | the other direction |
| note-from-list | note-from-list | click the last row's title | item view navigates with `trigger` |
| note-edit-from-list | note-edit-from-list | click the first row's pencil | straight to the edit pane |
| note-switch | note-switch | a note, the brand link, another note's title | the router removes the old note view, builds a new one |
| note-reuse-edit | note-reuse-edit | a note, the brand link, the same note's pencil | the router reuses the view (`update:edit`) |
| brand-to-list | brand-to-list | a note, then the brand link | region switch back to the list |
| note-missing | note-missing | deep link to an id not in the collection | `navigate("", { trigger: true })`: the list |
| note-bad-action | note-bad-action | deep link `#note/<id>/bogus` | note region shown, both panes hidden, no navigation item active |
| unknown-route | unknown-route | deep link `#no-such-page` | no route matches: both regions stay hidden (signed-out-like empty page) |
| note-create-blank | note-create-blank | spaces and Enter in the new-note field | trimmed to nothing: no request, field emptied (invalid input) |
| note-create-enter | note-create-enter | a title and Enter | `keypress` 13, `collection.create`, row added after the last row when the server answers |
| note-create-click | note-create-click | a title and the plus button | the button path; the note of the previous state is in the list after the reload |
| note-create-filtered | note-create-filtered | filter `gro`, then two notes created | `notes:add` runs the filter on the new row: one shown, one hidden |
| note-edit-save | note-edit-save | edit title and text, Tab out of the form, View | delegated `blur` saves (`set`, `change`, PUT), the view pane re-renders |
| notes-after-edit | notes-after-edit | page load | the edit reached the API; created notes sorted after the fixtures |
| note-delete-list | note-delete-list | the first row's trash | `destroy` (DELETE), the row removed |
| note-delete-nav | note-delete-nav | a note, Delete in the navigation | `confirm` accepted, DELETE, back to the list with `replace` |
| notes-empty | notes-empty | every remaining row's trash | the empty list |

Noise measured while preparing this file (macOS, Chrome 159, frozen clock): the original against its second capture differs by
**0 px in all 50 results**, no console error in any state; the only dialog is the `confirm` of `note-delete-nav` (both captures).
Every capture was opened: each state shows what the table says. One rig finding while preparing: the flow's `blur` action
(`element.blur()` from a script) did not make the original save, a real key (Tab) did; the flow uses `press: Tab`.

## Pass criteria

- Every state at both viewports (50 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor (0 px if it stays clean) and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not
  captured fails.
- The port: React 19 function components with hooks, a router library for the two routes (React Router 7; the original's hash
  addresses `#note/:id/:action` are kept, because the flow's addresses are the original's), state for the notes held in React (no
  Backbone, no jQuery, no Underscore in the port), `fetch` for the five REST calls, JSX for the three templates, Vite and
  TypeScript. The original's stylesheets (Bootstrap 3.1.1 and `app.css`) and Glyphicons are used unchanged. Showdown stays at 0.3.1
  (`showdown@0.3.1` from npm): another Markdown converter or version writes other HTML. If a security advisory flags it, the update
  is made in the port in its own pull request and its result is reported, the original stays pinned.
- At least twelve planted defects, written now (below), each caught or missed with a reason, plus an unchanged control copy that must
  pass; run on a GitHub-hosted runner (`web-mutants.yml`) and cited by run id.
- The proof that counts is the hosted run on `main`. The application passes with 50 of 50; otherwise it is recorded as failed.

Planted defects, fixed before the port (each goes into a fresh copy of the finished port, one at a time):

| Id | Defect | State expected to show it |
|---|---|---|
| sort-dropped | the list keeps the API's order instead of sorting by `createdAt` | notes |
| filter-case-sensitive | the filter compares without lower-casing | notes-filter |
| filter-skips-new | a note created while a filter is set is always shown | note-create-filtered |
| enter-ignored | Enter in the new-note field no longer creates a note | note-create-enter |
| blank-not-trimmed | the new-note title is not trimmed, so spaces create a note | note-create-blank |
| input-not-cleared | the new-note field keeps its text after a create | note-create-click |
| new-note-prepended | a new note goes to the top of the list, not after the last row | note-create-enter |
| blur-not-saving | the edit form's blur handler is dropped | note-edit-save |
| save-not-sent | the edit updates the screen but sends no PUT | notes-after-edit |
| markdown-as-text | the Markdown HTML is rendered as text, not as markup | note-view |
| nav-active-wrong | the navigation keeps View active in the edit pane | note-edit |
| missing-note-shown | a missing id shows an empty note instead of going to the list | note-missing |
| bad-action-falls-back | an unknown action shows the view pane | note-bad-action |
| catch-all-list | an unknown address shows the list | unknown-route |
| delete-row-stays | a row deleted from the list stays on screen | note-delete-list |
| delete-stays-on-note | Delete in the navigation removes the note but stays on its page | note-delete-nav |
| textarea-rows | the textarea has 10 rows instead of 15 | note-edit |

Rules for the port: written from this pack's files, the application's source, the Backbone 1.1.2 and React documentation, and the
DOM the built original renders. No coordinate, size, colour or text value is taken from the original's captures or from a judge's
output: CSS comes from the original's stylesheets, markup from its templates and `index.html`. The whole port is written before
anything is compared; the numbers of the first complete local run are kept as they are. Every place where the pack was wrong or
silent is logged in `PORT-LOG.md`. No change to a comparator, a tolerance, the flow, the mock or this state list after the port
starts, except as a dated amendment below.

## Not compared

Hover and focus styles, scrolling, the `confirm` answered with Cancel (the capture accepts every dialog), the browser's back
button and history entries (`replace` is not visible on screen), `console.log` output, the document title (static), the Bootstrap
collapse script (the application's CSS turns the collapse off), markup in note titles (`<%= %>` is not escaped: the port will
escape it, a known difference that plain data does not show), the request bodies and their key order (only what the API stores and
answers is seen through later states), concurrency, the real Express and MongoDB server, the `notes` (LocalStorage) variant of the
application, other browsers, dark mode.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
