---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://getbootstrap.com/docs/4.0/components/carousel/
---
# Replacing jQuery plugins

A plugin is a library that writes its own DOM. To keep the page the same, the port must render that DOM, so first read what the
plugin renders in the built original (not its options). Then choose, per plugin:

| id | Situation | Do | Why |
|---|---|---|---|
| plugins.01 | Any plugin | Capture the original's DOM for every state the plugin is in (empty, filled, sorted, filtered, open, closed) before choosing | The options do not say which wrappers, classes and generated ids end up in the page. |
| plugins.02 | The plugin's stylesheet is the look (`datatables.min.css`, `bootstrap.min.css`) | Keep the stylesheet unchanged and render the class names it styles | Rewriting the look is a second migration; keep it for a later change. |
| plugins.03 | A React version of the same library exists and renders the same DOM | Use it only after a capture shows the same DOM | A wrapper of the same name often renders different markup. |
| plugins.04 | No React version renders the same DOM, and the plugin's part is small (one table, one modal) | Write the component and render the plugin's DOM by hand | Fewer moving parts than an adapter; the check proves the markup. |
| plugins.05 | A large plugin (a grid with editing, a tree, a rich editor) | Wrap the plugin in a component (`useRef` + `useEffect` that creates and destroys it) as a first step; replace it later | Rewriting it by hand is a project of its own. Record it as not replaced in the port log. |
| table.01 | DataTables: `$('#t').DataTable({ data, columns, ordering, searching, scrollY, dom, buttons })` | A component that keeps rows, sort column and direction, and the search text in state, and renders DataTables' wrappers, the `sorting`/`sorting_asc` classes and the empty-table row | The empty table, the search box and the sort arrows are DataTables markup. *Docs only*: neither sample has one. |
| table.02 | DataTables search (filters on every key) | Filter the rows from state on `input` | DataTables' default "smart" search: every word typed must appear somewhere in the row's text, in any order, case-insensitive. *Docs only*: neither sample has one. |
| table.03 | DataTables `scrollY` | Two tables: a header table in `.dataTables_scrollHead` and the body table with a hidden header row | The visible header is a copy; clicks go to it. *Docs only*: neither sample has one. |
| modal.01 | Bootstrap `$('#m').modal('toggle')` / `data-toggle="modal"` / `data-bs-toggle` | State `open`, and render what Bootstrap writes: open, `display: block` on the modal, `modal-open` on `body` and a backdrop as the last child of `body`; closed, `display: none` and an empty `class` on `body` (not none). Bootstrap 3 uses `.modal.fade.in` and `.modal-backdrop.fade.in`; 4 and 5 use `.show` and add `aria-modal` | The backdrop and the body class are outside the modal's markup. Proven on the second sample (Bootstrap 3): the add, edit and close states pass at 0 px, and leaving out the backdrop is caught. |
| modal.02 | One modal closed and another opened by the same handler | Both state changes in that handler | The page must never show both or neither. *Docs only*: neither sample has one. |
| pagination.01 | pagination.js (`$('.x').pagination({ dataSource, pageSize, callback })`) | A component from the page's data and number: `.paginationjs` > `.paginationjs-pages` > `ul` with a disabled `«` (an `<a>` without `href`), one `li.paginationjs-page` per page with `data-num`, the active one's link without `href`, then `»`; the callback's page of rows rendered by the list | Every link but the current page's has `href=""`, which a click must not follow. With no data it still draws `«` disabled and an enabled `»` to page 2 and no page links: keep that. Proven on the second sample (all-employees, page-2, search states). |
| datepicker.01 | jQuery UI datepicker or bootstrap-datepicker on an input | Keep the input's value format, render the calendar the plugin draws only for states that open it | *Docs only*: neither sample has a date picker. The value format is what is submitted. |
| validation.01 | jQuery Validation (`$('form').validate()`) messages | Render the same `label.error` elements after the same events (`keyup`, `focusout`, submit) | *Docs only*: both samples use the browser's `required`. |
| carousel.01 | Bootstrap 4 carousel (`data-ride="carousel"`, `.carousel-control-next`) | Render the same `.carousel`, `.carousel-item.active` and indicator markup; move `active` on the arrows; keep the 5 s automatic slide | The sample's home page. The automatic slide is not compared (the flow captures in less than 5 s). |
