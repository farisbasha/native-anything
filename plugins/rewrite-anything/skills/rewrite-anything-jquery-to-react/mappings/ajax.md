---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/an-apluss/job-listing/blob/fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad/public/js/dashboard.js
---
# AJAX

`$.ajax` and its shorthands to `fetch`. The first sample, a job board against json-server, uses every row below except `ajax.05`'s `always`.

| id | jQuery | React | Why |
|---|---|---|---|
| ajax.01 | `$.ajax({ url, method, data })` with `success` / `error` | `fetch` in an effect or a handler, then state | `error` runs for any status outside 200-299 and for a body that is not the `dataType` asked for. The job board passes no `error`: a failed request does nothing. |
| ajax.02 | `data: { a: 1 }` on a GET | `URLSearchParams` in the URL | jQuery serialises objects into the query for GET and the body for POST, PATCH and PUT, form-encoded unless `contentType` says JSON: the job board sends its job form-encoded and its new user as JSON. |
| ajax.03 | `dataType: 'json'` | `res.json()` after checking `res.ok` | |
| ajax.04 | `$.getJSON`, `$.get`, `$.post` | The same `fetch` calls | *Docs only.* |
| ajax.05 | `$.ajax(...).done().fail().always()` | `try / catch / finally` | The job board uses `.done` only. |
| ajax.06 | A hard-coded API address (`http://localhost:3000`) | The same address, or one setting read at build time, defaulting to it | The proof's mock listens on the original's address so the original needs no change. |
| ajax.07 | `success` that appends rows without clearing, after a call that was preceded by `.empty()` | Replace the list from the response | Order matters: `.empty()` then a new GET shows the server's order, not the order of the edits. |
| ajax.08 | A GET with `data: 'text'` (a string) | Append `&text` to the URL | jQuery adds string data to the query of a GET: the job board's sign-up asks for `/users?userName=kemi&kemi`. |
