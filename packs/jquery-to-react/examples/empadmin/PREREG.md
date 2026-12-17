# Second application: pre-registration (EmpAdmin)

Written 18 December 2026, **before any line of its port exists**. The original was built and captured to choose the states and to
check that each one is reached; nothing was ported. The pack's first application (the job board) has no modal; this one adds a
Bootstrap modal, a pagination plugin, a Mustache template, a dropdown and the messages jQuery applications give with `alert` and
`confirm`.

## Application

- Repository: https://github.com/asrinivas61/EmpAdmin_JqueryAjax
- Commit: 7c35f41d4bfc99274030a780ccf0dad2e982bc0b
- Licence: MIT, `LICENSE` at that commit (copyright 2016 asrinivas61). Vendored: jQuery 3.1.1, Bootstrap 3.3.7, pagination.js 2.0.7,
  Mustache, all MIT (headers read).
- What it is and who uses it: a one-page employee admin written with jQuery: a paginated table rendered with Mustache, add and update
  in a Bootstrap modal, search by first name, delete with a confirmation, all through `$.ajax` against json-server. A learning project
  (no public deployment), chosen because it has what the first application lacks and no third-party brand or photograph.
- Size: one page, about 410 lines of HTML and jQuery, 5 kinds of request, 12 states compared.
- Candidates you looked at and why you did not use them: about 680 permissively licensed jQuery repositories were scanned; only three
  had a modal, forms, a list and data that can be mocked without a brand. Muzan67/taskmaster-pro (a date picker too, but `localStorage`
  only and an MIT licence of unclear origin) and uskhaan/bootstrap-jquery-crud-frontend (a dead API host, student code) were passed
  over. None was ported.

**The logo** (`img/icon-hcm.png`, a generic icon, 802 x 802 PNG) is replaced on both sides by a neutral picture of the same file name,
size and format, pinned by sha256 (`placeholders/`), as `pre-port.07` asks. Layout, size and position are still compared. The commented-out
footer in `index.html` names other sites; it is a comment and is never rendered.

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), the pack's second application (`app: empadmin`).
- Setup: the files of `EmpAdmin_jQueryAjax/` served as they are; an offline json-server stand-in on `http://localhost:5000`, the address
  the application calls, with **our own fixtures** (12 invented employees, so the list has two pages). The mock keeps what the flow
  writes; `reset.sh` puts it back before every capture run, and the writing states come last.
- Dialogs: the application reports success with `alert` and asks `confirm` before removing a row. The capture answers each like a person
  clicking OK and records it in the state's page log (#404); dialogs are recorded, not compared.
- Clock: `"clock": "running"` (Bootstrap 3's modal and jQuery's `fadeOut` are timed).
- Headless Chrome, phone 384 x 762 and desktop 1280 x 900, light.
- Local runs on macOS only: port 5000 is held by AirPlay Receiver, so local captures reach the mock through a proxy that maps
  `localhost:5000` to it (not part of the proof; hosted ubuntu runners have nothing on port 5000).

## What will be compared

[flow.json](flow.json), 12 states, 24 results.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| start | start | 0 scripted step(s) from the page load | page load: navigation, sidebar, the heading row with the add button and the search box, no list yet |
| all-employees | all-employees | 2 scripted step(s) from the page load | All Employees: GET /employee, the first page of 10 rows built with Mustache, pagination.js pages 1 and 2 |
| page-2 | page-2 | 4 scripted step(s) from the page load | pagination.js: page 2 of the list |
| admin-menu | admin-menu | 2 scripted step(s) from the page load | Admin Profile: the Bootstrap dropdown opens |
| add-open | add-open | 2 scripted step(s) from the page load | the plus button: the Bootstrap modal opens with its backdrop, 'Add Employee Details:' |
| add-filled | add-filled | 6 scripted step(s) from the page load | the modal's fields typed key by key |
| search-found | search-found | 5 scripted step(s) from the page load | a first name typed, the search icon clicked: GET /employee?first_name=, the matching row |
| search-none | search-none | 5 scripted step(s) from the page load | a name nobody has: the table toggled away and 'No Employee records found.' |
| edit-open | edit-open | 4 scripted step(s) from the page load | the pencil on employee 3: GET /employee?id=3, the modal retitled 'Update Employee Details:' and filled, the button 'Update Employee' |
| add-done | add-done | 8 scripted step(s) from the page load | the filled modal sent: POST /employee, an alert (accepted, recorded), the modal closes; the list is not reloaded |
| edit-done | edit-done | 7 scripted step(s) from the page load | employee 3's last name extended and sent: PUT /employee/3, an alert, the modal closes, the list is reloaded |
| delete-done | delete-done | 4 scripted step(s) from the page load | the trash on employee 4: DELETE /employee/4, a confirm (answered OK, recorded), the row removed |

## Pass criteria

- Every state at both viewports (24 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not captured fails.
- Noise measured while preparing this file (macOS, Chrome 159, running clock, mock reset before each run, logo placeholder in place):
  the original against its second capture differs by 0 px in all 24 results, with no console error; the three dialogs (two alerts,
  one confirm) are recorded the same in both runs. The hosted run measures its own floor.
- At least ten planted defects, most of them behaviour (the modal, the pagination, the search, the requests, the row removed only on
  OK), each caught or missed with a reason, plus an unchanged control copy that replays the same writing states.
- The proof that counts is the hosted run on `main`. The application passes with 24 of 24; otherwise it is recorded as failed. The pack
  counts as proven on two applications only when both pass.

Rules for the port: written from this pack's files (as merged with the first application), the application's source and the DOM it
renders. The whole port is written before anything is compared; the first complete local run is kept as it is.

## Not compared

The content of the logo (placeholder), the dialogs' texts (recorded only), the sidebar's collapse button on phones, the dropdown's
other links, scrolling, hover and focus styles, other browsers, the real json-server.

## Amendments

<!-- Empty until the port starts. -->
