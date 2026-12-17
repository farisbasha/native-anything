# Pre-registration: jquery-to-react

Written 18 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports)
to choose the states and to check that each one is reached; nothing was ported.

## Application

- Repository: https://github.com/an-apluss/job-listing
- Commit: fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad
- Licence: MIT, `LICENSE` at that commit (copyright 2019 Anuoluwapo Akinseye)
- What it is and who uses it: a multi-page job board written with jQuery 3.4 and Bootstrap 4 against json-server: a public list of
  jobs, a detail page, sign-in, sign-up and an admin dashboard that creates, updates and deletes jobs with `$.ajax`. A small
  learning project (no public deployment); chosen because `$.ajax` against a REST API, string-built DOM and page-to-page navigation
  are the most common shape of jQuery code still in production.
- Size: 5 pages, about 880 lines of HTML, jQuery and CSS; 7 kinds of request; 18 states compared.
- Candidates you looked at and why you did not use them: julianganjs/inventory-management-system (MIT; DataTables and four Bootstrap
  modals, but themed as a real clothing brand's system, and proofs store and publish captures: rejected for the trademark risk);
  mb-ui/modular-jquery-example (MIT; jQuery UI dialog, date picker, validation plugin, but its font IRANSansWeb is commercial and its
  data is static JSON); tastejs/todomvc jQuery (no request, no modal); RossNE99/Delish-Discoveries (MIT, `fetch` not `$.ajax`, CDN
  links to `latest`); SabaUrgup/CRUD-with-jQuery_Ajax-Bootstrap (MIT, needs an ASP.NET backend, stylesheets outside the repository);
  evoluteur/evolutility-ui-jquery (MIT, Backbone); about twenty more found by code search were server-rendered (PHP, ASP.NET,
  Django) or copyleft. None was ported.

**This application has no modal and no date picker.** The pack's `modal.*` and `datepicker.*` rules stay *docs only* until a second
application has them; that second application (permissive, a modal, no third-party brand) is still being looked for.

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`)
- Setup: the files of `public/` served as they are; an offline mock of json-server on `http://localhost:3000`, the address the
  application calls ([mock-api/server.mjs](../examples/job-listing/mock-api/server.mjs)). The mock answers the json-server requests
  the application makes, with json-server's shapes, from **our own fixtures** (invented people and companies: the upstream `db.json`
  names real ones). The mock keeps what the flow writes, like json-server; `reset.sh` puts it back before every capture run, and the
  states that write come last in the flow.
- **No photograph of a person is captured.** The three carousel photos (`public/images/home1-3.jpg`, 688 x 365 JPEG, photographs of a
  person) are replaced, on both sides, by neutral pictures with the same file name, pixel size and format (solid grey, the file name
  in the middle): [placeholders/](../examples/job-listing/placeholders), pinned by sha256 in `placeholders/apply.sh`, which also
  checks that each replaced photo has the same pixel size. The replacement happens in the built folder before each capture, never in
  the pinned checkout. **Layout, size and position of the pictures are still compared; only the photo content is not.** The
  application has no other photograph.
- Clock: `"clock": "running"`, starting 2 March 2026 09:00 UTC. The dashboard switches panels with jQuery `fadeIn` and `fadeOut`, which
  time themselves with `Date.now()`: under the default frozen clock they never end and the capture shows a state no person sees
  (the table still there and the form invisible). A created job's date comes from the same clock (`2026/3/2`).
- Driver: an action that loads another page (most of this application's buttons) is followed to that page (#365). Typing uses real
  key events (`keys`) where the flow fills a form, and `select` for the two selects.
- Headless Chrome, phone 384 x 762 and desktop 1280 x 900, light.

## What will be compared

[examples/job-listing/flow.json](../examples/job-listing/flow.json), 18 states, 36 results.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| home | home | 0 scripted step(s) | job cards built by $.ajax and string templates, descriptions cut to 90 characters, the Bootstrap carousel's first slide |
| carousel-next | carousel-next | 2 scripted step(s) | the carousel's next arrow: the second slide |
| single | single | start /single.html?id=2, 0 scripted step(s) | a deep link with ?id=2: the job's detail page built from GET /jobs |
| single-from-home | single-from-home | 2 scripted step(s) | View on the second card: a page load to single.html?id=2 |
| signin | signin | start /signin.html, 0 scripted step(s) | the sign-in page |
| signup | signup | start /signup.html, 0 scripted step(s) | the sign-up page |
| signin-empty-submit | signin-empty-submit | start /signin.html, 2 scripted step(s) | Signin pressed with both fields empty: the browser's required-field message, no request |
| dashboard-signed-out | dashboard-signed-out | start /dashboard.html, 1 scripted step(s) | a direct load of the dashboard without a stored user: sent to the sign-in page |
| dashboard | dashboard | start /signin.html, 4 scripted step(s) | sign-in form filled and sent: GET /users, the admin is stored, the dashboard lists the jobs |
| create-open | create-open | start /signin.html, 6 scripted step(s) | Create Job: the table fades out, the form fades in |
| create-empty-submit | create-empty-submit | start /signin.html, 8 scripted step(s) | Create Job pressed on the empty form: the browser's required-field message |
| create-filled | create-filled | start /signin.html, 13 scripted step(s) | every field typed key by key, two selects chosen |
| signup-not-admin | signup-not-admin | start /signup.html, 6 scripted step(s) | sign-up form filled and sent: POST /users, the new user is stored, the dashboard sends a non-admin back to sign-in |
| create-done | create-done | start /signin.html, 15 scripted step(s) | the filled form sent: POST /jobs, the form fades out, the table is reloaded with the new job, the success message |
| edit-open | edit-open | start /signin.html, 6 scripted step(s) | Update on job 2: the edit form fades in, filled by GET /jobs/2 (the selected option's text is overwritten, as the original does) |
| edit-done | edit-done | start /signin.html, 9 scripted step(s) | the title changed and the form sent: PATCH /jobs/2, the table reloaded, the success message |
| delete-done | delete-done | start /signin.html, 6 scripted step(s) | Delete on job 3: DELETE /jobs/3, the row removed, the success message |
| logout | logout | start /signin.html, 6 scripted step(s) | Logout: the stored user removed, the sign-in page |

## Pass criteria

- Every state at both viewports (36 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor and the console check (`pageChecks.console`); no waiver, no ignore rule, no hand-typed tolerance; a state that is not
  captured fails.
- Noise measured while preparing this file (macOS, Chrome 159, running clock, mock reset before each run, placeholders in place): the original against its
  second capture differs by 0 px in all 36 results, with no console error. The hosted run measures its own floor.
- At least ten planted defects, most of them behaviour (a request with the wrong method or data, a handler on the wrong event, a page
  that does not redirect, a fade that does not happen, the original's select bug fixed by mistake), each caught or missed with a reason,
  plus an unchanged control copy that must pass.
- The proof that counts is the hosted run on `main`. The application passes with 36 of 36; otherwise it is recorded as failed.

Rules for the port: written from this pack's files, the application's source and the DOM the built original renders. The whole port
is written before anything is compared; the numbers of the first complete local run are kept as they are. Every place where the pack
was wrong or silent is logged in `PORT-LOG.md`. No change to a comparator, a tolerance, the flow, the mock or this state list after
the port starts, except as a dated amendment below.

## Not compared

The content of the three carousel photographs (replaced by placeholders, see Setup), messages shown with `alert()` (wrong password, an existing user name, a short password: a flow cannot read an alert), the
carousel's automatic slide every 5 seconds, scrolling, hover and focus styles, other browsers, the real json-server (its stored file),
a modal and a date picker (the application has neither).

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
