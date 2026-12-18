---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/ryan-roemer/backbone-testing/blob/b0a43817638dd94ae665d6e0bd78f329db07cd74/notes-rest/app/js/app/routers/router.js
---
# Router

Written before the port from the Backbone 1.1.2 documentation (https://backbonejs.org/#Router, https://backbonejs.org/#Router-navigate,
https://backbonejs.org/#History-start), the React Router 7 documentation (https://reactrouter.com/api/data-routers/createHashRouter)
and the pinned sample.

| id | Backbone | React | Why |
|---|---|---|---|
| router.01 | Hash routes without a leading slash (`"note/:id/:action"`, addresses `#note/x/view`) | Keep the same addresses: write them as `Backbone.history.navigate` does (`location.hash = '#note/x/view'`, `location.replace(base + '#...')` for `replace`, `#` for the empty route) and let React Router's hash history read them (it adds the leading slash when it parses) | Links, bookmarks and the flow's `start` addresses are the original's; React Router's own `navigate` writes `#/note/...` and `#/` (Notes port, port log entry 4). |
| router.02 | `routes` with no catch-all | No catch-all route: an unknown address renders what the original renders (here nothing but the page chrome) | A port that sends every unknown address to the home page changes behaviour. |
| router.03 | `Backbone.history.start()` called only after the first `collection.fetch` | Render no route until the first load is done | Routes that look a model up in the collection (`collection.get(id)`) would find nothing and redirect. |
| router.04 | `collection.get(id)` missing, then `this.navigate("", { trigger: true })` | `navigate('', { replace? })` exactly as the original: `trigger` without `replace` adds a history entry | The list is shown; the address becomes `#`. |
| router.05 | `navigate(loc, { replace: true })` without `trigger` (a view keeps the address in step with its pane) | Update the address without running the route again (`navigate(loc, { replace: true })` while the component stays mounted, or `history.replaceState`) | Running the route again rebuilds the view and loses unsaved fields. |
| router.06 | A route handler that reuses a stored view for the same id and removes it for another id | Key the note component by id: the same id keeps it mounted, another id mounts a new one | The reused view keeps its typed values; a new one starts from the model. |
| router.07 | `<a href="#">` as the brand link | Keep the plain link: it sets the hash, the `""` route runs | No `Link` component needed; the address must still change. |
| router.08 | Route handlers that run on every `hashchange`, links with `href="#..."` | Run the route code when the location's pathname changes, not only its `key` | A hash change made by a link carries no history state: React Router 7 gives it the key `"default"`, the key of the first load, so an effect on the key alone misses it (Notes port, entry 3: the brand link did not return to the list). |
