---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/dashboard.js
---
# DOM, events and state

jQuery keeps the application's state in the DOM: an input's value, a row's cells, a `hidden` attribute. A component must hold that
state itself and render the same DOM. Written before the port of the first sample from the jQuery API documentation and the pinned
sample (an-apluss/job-listing); a row marked *docs only* is used by neither sample. dom.21 to dom.23 come from the second sample
(asrinivas61/EmpAdmin_JqueryAjax, [empScript.js](https://github.com/asrinivas61/EmpAdmin_JqueryAjax/blob/7c35f41d4bfc99274030a780ccf0dad2e982bc0b/EmpAdmin_jQueryAjax/js/empScript.js)).

| id | jQuery | React | Why |
|---|---|---|---|
| dom.01 | `$(document).ready(fn)` / `$(fn)` | The component's first render, then `useEffect(fn, [])` for what must run after it | Code that reads the DOM at ready time reads the first render. |
| dom.02 | `$('#x').val()` read at the moment of an event | Controlled state for every field the code reads or writes | The value lives in state, not in the input; read it from state. |
| dom.03 | `$('#x').val(v)` written by a handler (rewriting what the person typed) | Set the state to the rewritten value in the same handler | Otherwise the field shows what was typed, not what the handler wrote. *Docs only.* |
| dom.04 | `.on('keyup', fn)` / `.bind('keyup', fn)` | `onKeyUp` on the same element | Not `onChange`: keyup runs after the key, once per key, and not for a paste with the mouse. Prove it with a flow that types with `keys`. *Docs only.* |
| dom.05 | `.on('submit', fn)` with `event.preventDefault()` and `required` fields | `onSubmit` on the form, `required` kept | The browser checks `required` before submit fires: the handler never runs on an empty field, and the browser shows its own message. |
| dom.06 | `elem.hidden = true` / `.attr('hidden', true)` | `hidden={...}` from state | The node stays in the DOM; `hidden` is an attribute, not a removal. *Docs only.* |
| dom.07 | `$('#a').append('<tr>...')` building HTML strings | Map state to elements | The string's whitespace and attribute order are the DOM; read the rendered DOM, not the string. |
| dom.08 | Delegated `$('#table').on('click', 'td.edit', fn)` | `onClick` on each cell, or one handler on the table reading `event.target.closest` | The handler runs for rows added later; so must the port's. |
| dom.09 | A handler bound inside another handler (`$('#m').on('click', '#ok', ...)` each time a row is chosen) | One handler that reads the row chosen last | Each binding adds a handler: the original may act more than once. Find out what it really does before porting it. *Docs only.* |
| dom.10 | Two elements with the same `id` in two forms, selected as `$('#form').find('input[id=x]')` | Scope state per form | `document.getElementById` returns the first one only. *Docs only.* |
| dom.11 | Inline `onclick="..."` attributes and `alert()` | `onClick` calling the same function, `window.alert` kept | An alert blocks the page; keep it if the original has it. The job board reports a wrong password, a taken user name and a short password this way; a flow cannot read them. |
| dom.12 | `window.location.href = 'dashboard.html'` after a request, a guard on page load that sends the visitor to `signin.html` | Keep the pages as pages (one entry per HTML file), or one router with the same addresses; navigate with `location.href` where the original does | A full page load resets everything held in memory; only `localStorage` survives, as in the original. |
| dom.13 | `.fadeIn()`, `.fadeOut()` (400 ms by default) to switch panels | Show and hide by state, and animate opacity over the same 400 ms ("swing" easing) with the same end state (`display: none` after fading out, no inline style after fading in); a fadeIn of a shown element and a fadeOut of a hidden one do nothing | A person sees both panels for a moment, then one; a flow that waits sees only the end state. Capture with `"clock": "running"`. |
| dom.14 | `$('#select option:selected').text(value)` to "select" a value | Change the selected option's text, as the original does | It does not select anything: it renames the option that was selected. A select can end up with two options of the same text. The element tree does not hold a select's shown text: only the pixel check sees this. |
| dom.15 | `.text()` of the selected option sent instead of `.val()` | Send the option's text | The API stores what the original sends. |
| dom.16 | An HTML string the browser repairs while parsing: `<p><h6>Label</h6>value</p>` | Render the repaired DOM: `<p></p><h6>Label</h6>value<p></p>` | A heading cannot sit inside a paragraph: the parser closes it and turns the stray `</p>` into a new empty one. JSX does not repair, so the nested version gets other margins. Read the DOM, not the string. |
| dom.17 | `<img src="" alt="">` | `<img alt="" />` | React 19 leaves out an empty `src`; neither version draws anything. |
| dom.18 | A page whose markup sits directly in `<body>` | Render the page into `document.body` | A wrapper element (`<div id="root">`) adds a box the original does not have. |
| dom.19 | API text put into an HTML string (`<h4>${job.title}</h4>`) | Render it as text and record the difference | The original turns markup in the data into elements; the port escapes it. Not visible with plain data; a security fix, written down as a known difference. |
| dom.20 | A page that is static HTML in the original (a form with no data) | Render its first frame into the HTML at build time (`renderToString`) and hydrate it | Measured: on Chrome for Linux at a phone's scale, the same DOM inserted by a script after load draws text a sub-pixel off (1 to 44 px of button label), while the same DOM parsed with the page matches the original at 0 px. |
| dom.21 | Inline handlers in the markup (`<a onclick="empList()">`) that other code, a test or a flow selects by (`a[onclick='empList()']`) | Keep the function on `window` and set the attribute after mount (`ref={(el) => el?.setAttribute('onclick', 'empList()')}`); let only that handler call it | React does not render string `on*` props, so the element the selector names is gone: the second sample's pre-registered flow could not click it (7 of 12 states not captured on the first run). A React `onClick` as well would run the function twice. |
| dom.22 | A prerendered page hydrated on `document.body` (dom.18, dom.20) | Make the body exactly the render: replace the template's body content (fail the build if it held more than whitespace) and write nothing after `</body></html>` | The parser moves whitespace after `</body>` and `</html>` into the body's last text node; React then reports a text mismatch (error #418) on every state and rebuilds the page. Measured on the second sample: 24 of 24 console failures, then 0. |
| dom.23 | A Mustache or string template written with `.html()` (`<tr class="{{id}}">`, an unclosed `<h3>`) | JSX that renders the DOM the template produces, including what the parser makes of its mistakes | The second sample's "No records" template ends with `<h3>` instead of `</h3>`: the page shows a second, empty heading with the same style. Read the DOM, not the template (as dom.16). |
