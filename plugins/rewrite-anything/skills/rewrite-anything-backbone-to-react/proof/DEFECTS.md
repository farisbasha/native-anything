# Planted defects: backbone-to-react (Notes, Backbone.js 1.1 to React 19)

The seventeen defects of [PREREG.md](PREREG.md), written before the port, each planted alone in a fresh copy of the finished port by
[examples/notes/mutants.sh](../examples/notes/mutants.sh), built like the port (`copy-showdown`, `tsc`, `vite build`), captured with the
proof's own flow steps (the writing states before it replayed from reset data) and judged against the original captured twice:
**structure**, **pixel** with the default thresholds (`--tolerant`), **strict pixel** (budget = the noise floor of the original) and the
**console** check. "Caught" = at least one check fails a state. No defect, threshold or tolerance was changed after a result. A control
row comes first: the port unchanged, built and judged the same way over the fifteen states the defects touch, passes all four checks,
so a "caught" is the defect and not the build: control `control-unchanged` gave pass, pass, pass, pass. Every defect is in
`port/src/App.tsx`.

| Id | Defect | Where | States | Structure | Pixel | Strict pixel | Console | Result | Why missed |
|---|---|---|---|---|---|---|---|---|---|
| sort-dropped | the list keeps the API's order instead of sorting by `createdAt` | App: first load | notes | fail | fail | fail | pass | caught | |
| filter-case-sensitive | the filter compares without lower-casing | App: `isMatch` | notes-filter | fail | fail | fail | pass | caught | |
| filter-skips-new | a note created while a filter is set is always shown | App: `create` | note-create-filtered | fail | fail | fail | pass | caught | |
| enter-ignored | Enter in the new-note field no longer creates a note | App: new-note `onKeyDown` | note-create-enter | fail | fail | fail | pass | caught | |
| blank-not-trimmed | the new-note title is not trimmed, so spaces create a note | App: `create` | note-create-blank | fail | fail | fail | pass | caught | |
| input-not-cleared | the new-note field keeps its text after a create | App: `create` | note-create-click | pass | fail | fail | pass | caught | |
| new-note-prepended | a new note goes to the top of the list | App: `create` | note-create-enter | fail | fail | fail | pass | caught | |
| blur-not-saving | the edit form's blur handler is dropped | NotePanes: `onBlur` | note-edit-save | fail | fail | fail | pass | caught | |
| save-not-sent | the edit changes the screen but sends no PUT | App: `save` | notes-after-edit | fail | fail | fail | pass | caught | |
| markdown-as-text | the Markdown HTML is rendered as text | NotePanes: `#pane-text` | note-view | fail | fail | fail | pass | caught | |
| nav-active-wrong | the navigation keeps View active in the edit pane | App: route effect | note-edit | fail | fail | fail | pass | caught | |
| missing-note-shown | a missing id shows an empty note page instead of the list | App: route effect | note-missing | fail | fail | fail | pass | caught | |
| bad-action-falls-back | an unknown action shows the view pane | App: route effect | note-bad-action | fail | fail | fail | pass | caught | |
| catch-all-list | an unknown address shows the list | App: route effect | unknown-route | fail | fail | fail | pass | caught | |
| delete-row-stays | a row deleted from the list stays on screen | App: `remove` | note-delete-list | fail | fail | fail | pass | caught | |
| delete-stays-on-note | Delete in the navigation removes the note but stays on its page | App: NoteNav `onDelete` | note-delete-nav | fail | fail | fail | pass | caught | |
| textarea-rows | the textarea has 10 rows instead of 15 | NotePanes: `#input-text` | note-edit | fail | fail | fail | pass | caught | |

**17 of 17 caught.** `input-not-cleared` passes the structure check (the element tree does not hold an input's typed value) and is
caught by both pixel checks. The console check catches none: no defect throws or logs an error.

How it ran: [web-mutants.yml run 50401488804](https://github.com/farisbasha/rewrite-anything/actions/runs/50401488804) on a GitHub-hosted
ubuntu runner (Chrome of the image, node 22), desktop viewport 1280 only, on the final port (with the DOMPurify sanitiser, branch
`backbone-react/showdown-audit`), 19 December 2026; the original was built and captured by the same script on the runner. The first
run, on the port before the sanitiser ([run 50379097329](https://github.com/farisbasha/rewrite-anything/actions/runs/50379097329)), gave
the same verdict in every cell. The `markdown-as-text` anchor was moved to the sanitised line before the second run; no defect,
threshold or tolerance changed. Reproduce: `RWA=dist/src/cli.js CHROME_BIN=... bash packs/backbone-to-react/examples/notes/mutants.sh <workdir>`.
