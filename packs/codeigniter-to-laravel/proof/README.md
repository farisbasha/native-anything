# Proof

Two proofs back this pack, both on one invoicing application (CodeIgniter 3.4) ported to Laravel 13; what they compare and what
counts was fixed before the port in [PREREG.md](PREREG.md). The original is named there only to say what it is; its logo and branded
artwork are replaced on both sides by neutral placeholders before any capture. `verified` needs both (`surfaces: [web, api]`), from
runs dispatched on `main`.

| Proof | Folder | Workflow |
| --- | --- | --- |
| web: 20 states, phone and desktop | [examples/invoicing](../examples/invoicing) | Web proof (hosted) |
| API: 114 requests, 10 tables, cookies, access matrix | [examples/api-codeigniter-to-laravel](../../../examples/api-codeigniter-to-laravel) | API proof (hosted) |

Status: experimental until a dispatched run on `main` writes the ledger.

## Result

Hosted runs on the pull request's branch (previews: they do not write the ledger; the ledger runs are dispatched on `main` after
the merge), on GitHub's ubuntu runners.

| Proof | Run | Result |
| --- | --- | --- |
| web | 50162652532 | **40 of 40** results pass (20 states on phone and desktop): structure, replica at a pixel budget of 0 px, console; verdict `pass`. The first hosted run of the port. |
| API | 50162658233 | 195 of 199, the first hosted run: three AJAX answers sent headers the original drops when output buffering is off, and one integer width (`PORT-LOG.md` entry 19). Kept as it is. |
| API | 50176858565 | **199 of 199** items pass: 114 requests, 10 logical tables (the schema and indexes included), cookies, the access matrix; no finding; noise floor 0 of 114; verdict `pass` |

Reports: [web/proof-report.v0.json](web/proof-report.v0.json),
[the API report](../../../examples/api-codeigniter-to-laravel/results/proof-report.v0.json). The first complete local run of the port
was 88 of 114 requests equal (all 26 others answered 500) and 10 of 10 tables ([PORT-LOG.md](PORT-LOG.md)).
Planted defects: [DEFECTS.md](DEFECTS.md): 17 of 22 caught (web 6 of 10, hosted run 50176897577; API 11 of 12, hosted run
50182225189); every miss is listed with its reason.

## Not covered

- Everything [PREREG.md](PREREG.md) lists under "Not compared": the modules outside sign-in, dashboard, clients, invoices and quotes
  as read, and payments; writing invoices and quotes; PDFs and e-mail; the client portal; languages other than English; the
  front-end build (the port serves the original's compiled assets).
- Deleting a client or a payment: the original never deletes on these routes (`keep.07`), so the port's delete paths are only checked
  to answer and keep the rows as the original does.
- The access matrix checks less than its 75 rows suggest: each role loses its session at its first refused page (the guest at `/`,
  the administrator at `guest`), and every later cell of that role is the sign-in redirect on both sides (PORT-LOG.md entry 15).
- Whitespace and attributes that change nothing on screen are invisible to the web proof (the planted defects `left-trim-views`,
  `echo-newline-kept`, `navbar-collapse-id`); the API proof compares the same pages as text and sees whitespace.
- Scrolling below the first viewport, hover, focus, animations, dark mode; browsers other than Chrome; performance.
