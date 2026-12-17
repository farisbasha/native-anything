# Port log: jquery-to-react, second application (EmpAdmin)

Written while preparing the pre-registration ([PREREG.md](PREREG.md), merged in #421) and during the port. The port was committed
whole (b10af12e) before its first comparison.

## What I read

- This repository: the first application's proof folder and PORT-LOG, the pack's mappings and checklists, docs/web-proofs.md, the
  pack cards (contrib.pack.28 for a second application), the web capture driver's page script (what the element tree records).
- The original at 7c35f41d: index.html, js/empScript.js, css/empAdmin.css, the pagination.js and Bootstrap 3.3.7 files it ships, the
  LICENSE; then its DOM in all 12 states of the flow at 1280 px, from a local dump.
- Upstream: Bootstrap 3 modal and dropdown (the classes and attributes they write), pagination.js 2.0.7 (its markup), Mustache's
  `{{ }}` escaping, React's hydration errors (#418) and how React treats `on*` props.

## Log

1. The page's static part (navigation, sidebar, heading row, modal, footer) was turned into JSX by a script that keeps every text
   node, whitespace included, and drops comments; the parts jQuery writes (list, pagination, modal state, dropdown, "no records")
   became state. Structure and pixels passed at 0 px on all 24 results from the first run that captured every state.
2. First run: 7 of 12 port states not captured. The pre-registered flow clicks `a[onclick='empList()']` and React does not render
   string `on*` props, so the link has no such attribute. The port now keeps the original's contract: `window.empList` and the attribute
   set after mount; only the inline handler calls it. (dom.21)
3. Second and third runs: structure and pixels 24/24, console 0/24, React error #418 (text mismatch) on every state. First guess,
   whitespace left from the template's body: fixed, still #418. A development build named it: the body's last text node is `"\n\n\n"`
   where the render has `"\n"`. The parser moves whitespace after `</body>` and `</html>` into the body. prerender.mjs now writes the
   body as exactly the render and nothing after `</body></html>`; fourth run 24/24 with a clean console. (dom.22)
4. The "no records" template is `<h3 ...>No Employee records found.<h3>`: the second tag opens a second, empty heading with the same
   style. The port renders both. (dom.23)
5. The search hides the existing table with `$('.table').toggle()` after a 400 ms animation and pagination.js's callback then writes a
   new table for an empty page only if there are rows: so the hidden table stays, with its inline `display: none`. The port keeps the
   last table and its style.
6. Bootstrap 3's modal leaves `class=""` on `<body>` after it closes, not no attribute; the backdrop is the last child of `<body>`.
   The port writes the body class itself and renders the backdrop last. (modal.01)
7. pagination.js renders `href=""` on every link except the current page's; a click on it must not reload the page. With an empty data
   set it still renders a disabled `«` and an enabled `»` to page 2. (pagination.01)
8. Delete sends `DELETE` first and asks `confirm()` after: the employee is gone on the server whatever the answer, and OK only removes
   the row. The port keeps that order; the flow accepts dialogs (#404), so the row goes.
9. An update calls `empList()` again, which fades the "no records" heading and rewrites the list from the server, sorted by id; an add
   does not reload the list. Both kept.
10. The edit button fills the fields by setting their values directly (`$('#firstName').val(...)`), and nothing ever clears them (after
    an edit, the add form opens with that employee's values). The port departs from dom.02 here: the five fields are uncontrolled and
    read and written through refs, which keeps exactly the original's behaviour with the least code. It passes, but it is one sample.
11. On macOS, port 5000 (the address the original's code calls) belongs to AirPlay Receiver. Local runs put the mock on another port
    behind a small proxy and a Chrome wrapper that maps localhost:5000 to it; the hosted runners need neither.

## Turned into rules

- dom.21: entry 2
- dom.22: entry 3
- dom.23: entry 4
- modal.01: entry 6 (moved out of docs only)
- pagination.01: entry 7

## Not turned into rules

- Entry 5: the toggle-then-rewrite order of this one search is specific to how this page combines `.toggle()` and pagination.js.
- Entry 8: deleting before asking is this application's bug, kept as it is; the general rule is already "keep the order of requests".
- Entry 9: which actions reload the list is this application's behaviour, not a pattern.
- Entry 10: dom.02 is not changed. One port that used refs is not evidence that refs are the better default.
- Entry 11: a local machine's quirk, not a property of the migration; noted in mutants.sh.
