---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/ryan-roemer/backbone-testing/blob/b0a43817638dd94ae665d6e0bd78f329db07cd74/notes-rest/app/js/app/views/notes.js
---
# Views and templates

A Backbone view is an element plus code that writes into it by hand. A component renders that element from state. Written before
the port of the first sample (ryan-roemer/backbone-testing, `notes-rest`) from the Backbone 1.1.2 documentation
(https://backbonejs.org/#View) and the pinned source; a row marked *docs only* is not used by the sample.

| id | Backbone | React | Why |
|---|---|---|---|
| view.01 | `el: "#notes"`, a view bound to markup that `index.html` already holds | A component that renders that markup itself, attribute for attribute, inside the same parents | The markup of the page is part of the view: copy it from `index.html`, not from memory of Bootstrap. |
| view.02 | `tagName: "tr"`, `className`, `id: function () { return this.model.id; }` | The same tag, `className` and `id` on the component's root | The id is often used by other views as a selector (`$("#" + model.id)`); keep it even when the port no longer selects by it. |
| view.03 | `_.template(str)` with `<%= x %>` | JSX with `{x}` | `<%= %>` inserts raw HTML, `<%- %>` escapes. JSX escapes: plain text renders the same, markup in the data does not. Record it as a known difference; never add `dangerouslySetInnerHTML` for plain fields. |
| view.04 | A template whose value is HTML made by a library (`converter.makeHtml(text)` in `<%= text %>`) | `dangerouslySetInnerHTML={{ __html: html }}` on the same element, same library and version | That value is meant to be markup; a different Markdown library or version writes different HTML (other `<p>`, ids, entities). |
| view.05 | Whitespace inside template strings (`"  <div ..."` joined with `+`) | Leave it out unless it sits between inline elements | Spaces between block elements draw nothing; between inline elements (two `<span>`s, a glyph and a label) they are a visible gap. Read the rendered DOM. |
| view.06 | `$(".region").not(".region-notes").hide(); $(".region-notes").show();` | One piece of state (which region is shown) and `style={{ display: 'none' }}` on the others; keep hidden elements in the DOM | Elements hidden by jQuery stay in the page; removing them changes nothing on screen but drops what later states read (a note view kept for reuse). |
| view.07 | `this.$(".pane").not(paneEl).hide(); this.$(paneEl).show()` with a pane id built from the route (`"#note-pane-" + action`) | Show the pane whose name equals the action, hide all others | An action with no pane hides every pane; a port that falls back to a default pane differs. |
| view.08 | A child view that renders into an element of its parent (`el: this.$("#note-pane-view-content")`) | A child component rendered at that place | The child does not add a wrapper element: it writes into the parent's element. |
| view.09 | `view.remove()` of a child or an item view on `destroy` | Remove the item from the list state; the component unmounts | Removing a DOM node while the state still holds the item brings it back on the next render. |
| view.10 | `autofocus` on an input inside a region that is hidden when the page loads | Plain `autoFocus` only if the original's field has the focus in its first capture; otherwise leave it out | The browser skips `autofocus` on an element that is not rendered; React's `autoFocus` calls `focus()` after mount and draws the focus ring. |
| view.11 | A vendored browser library that also checks for CommonJS (`if (typeof module !== 'undefined') ...`), such as Showdown 0.3 | Load the pinned npm file with a classic `<script>` before the bundle, as the original does, and read the global | In a bundle `module`, `exports` and `require` exist, and the library takes its Node path: Showdown 0.3.1 calls `fs.readdirSync(__dirname)` and the page stops (first run of the Notes port: 0 of 25 states loaded). |
