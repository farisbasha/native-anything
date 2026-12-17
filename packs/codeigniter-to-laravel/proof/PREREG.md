# Pre-registration: codeigniter-to-laravel

Written 18 December 2026, **before any line of the port exists**. The original was built, set up, seeded and captured on hosted
runners, and its request list was replayed against itself (the A/A runs below), to choose the states and requests and to check that each
can be reached. No Laravel code was written or run against it. This file is the contract: the port is written after it is merged.

## Application

- Repository: https://github.com/InvoicePlane/InvoicePlane (named here only to say what the original is; see "Name and artwork")
- Commit: `aaeea1e4825785c6138fa84be49ac373bac4f0af` (tag v1.7.2, committed 27 August 2026)
- Licence: MIT, `LICENSE.txt` at that commit ("Copyright (c) 2012-2014 InvoicePlane.com", the MIT text). The same file opens with a
  notice on the name and the logo: they may be used only in a context related to the application, and may not be altered. GitHub
  shows NOASSERTION because of that notice; the code licence itself is MIT.
- What it is and who uses it: a self-hosted invoicing application (clients, quotes, invoices, payments, a client portal), about
  3,300 stars and 900 forks, maintained since 2014, releases through 2026. CodeIgniter 3.4 (the `pocketarc/codeigniter` fork that
  keeps CodeIgniter 3 running on PHP 8), HMVC modules, MySQL or MariaDB.
- Size: 29 modules, 382 PHP files under `application/`, 147 views. **The scope is deliberately limited** to six areas (sign-in,
  dashboard, clients, invoices and quotes as read, payments), listed below; everything else is under "Not compared".
- Candidates you looked at and why you did not use them: `opensourcepos/opensourcepos` (4,600 stars) moved to CodeIgniter 4
  (`codeigniter4/framework` 4.7.6 in its composer.json), outside a CodeIgniter 3 brief; `lonnieezell/Bonfire` (1,400 stars) has no
  licence file GitHub recognises and no push since 2019; `syauqi/learnify` (MIT, 320 stars) has not been pushed since 2022 and has
  few users; `scoumbourdis/grocery-crud` is a GPL-3.0 library, not an application. None was built, captured or ported.

### Name and artwork

The maintainer accepted this original on three conditions, which this proof keeps:

1. **No mark in our captures.** The application's logo and branded artwork are replaced, on **both** sides and before any capture, by
   same-size neutral grey placeholders of our own (`examples/invoicing/orig/placeholders/`). `orig/placeholders.txt` pins every
   replaced file by the sha256 of the original's file at the pin and the sha256 of its placeholder; `orig/overlay.sh` refuses to run
   when either differs. The six files: `favicon.ico`, `assets/core/img/favicon.png`, `logo_200x100.png`, `logo_400x200.png`,
   `logo.svg` (all 64 x 64, 200 x 100, 400 x 200 as the originals) and `uploads/logo_300x150.jpg`. The overlay is applied to the
   extracted copy that is served; the original's git tree is never changed (`build-original.sh` checks the checkout is clean). The
   port serves the same overlaid assets.
2. **The name only to say what the original is.** It appears in this file, in `build-original.sh` and in `pack.yaml` (the source of
   the example). The proof's id, title and folder are neutral (`codeigniter-to-laravel-invoicing`, "An invoicing application",
   `examples/invoicing/`), the ledger entry names no application, and the application's own pages keep the name where they print it
   (the page title, a "please enable JavaScript" line): that is the original's text, compared as it is.
3. **Never on our posters.** The pack's poster names only CodeIgniter 3 and Laravel; no capture of this proof goes into
   `brand/captures.json`.

## Proof kind and setup

- Kind: **both web and API.** `verified` needs both the web and the API proof.
- Setup, the same on both sides:
  - one PHP 8.3 image (`examples/invoicing/php/Dockerfile`: PHP 8.3 on Debian bookworm with mysqli, pdo_mysql, gd, intl, bcmath and
    `libfaketime`; base images pinned by digest), one MariaDB 11.8 image (pinned by digest, `db.sh`), one database per side;
  - **frozen clocks**: PHP under `libfaketime` at 2026-06-01 12:00:00 UTC; the database answers `NOW()` and `CURDATE()` with the
    same instant for the application's user (`init_connect` sets the session timestamp). The dashboard and the overdue list depend
    on both;
  - **the build** (`build-original.sh`): the pinned commit, `composer install --no-dev`, the application's own front-end build
    (`yarn build`, Grunt and Sass, Node 22 image pinned by digest), the placeholders, and `ipconfig.php` written from the
    application's own `ipconfig.php.example` with only the database name, user and password set;
  - **configuration from the environment only** (`orig/env.sh`): `IP_URL`, the database address, `COOKIE_SECURE=false` (plain HTTP on
    127.0.0.1), `SESS_SAVE_PATH=/tmp` (the example file leaves it empty) and a fixed `ENCRYPTION_KEY`. Nothing else is changed;
  - **the seed** goes through the original's own pages, once per build, under the frozen clocks: the setup wizard (`orig/setup.sh`:
    language, database, tables, the first account `admin@example.test`, calculation info), then (`orig/seed.sh`) a guest account
    (user type 2), a 20 % tax rate, 6 clients (one inactive, one with non-ASCII text), 7 invoices (draft, sent, viewed; dates from
    March to June 2026, with and without tax), 3 payments (one invoice paid in full, two in part) and 4 quotes (draft, sent, approved,
    rejected). The random values those pages draw (the guest links of invoices and quotes, the cron key, the password hashes and
    their salts) are then set to fixed ones (`orig/fixed-keys.sql`: the hashes are the original's own output for the two passwords), so
    every build of the pin gives the same database (checked: two local builds give byte-identical dumps). The database is then dumped: `seed.sql` starts the original on every run; the port builds its own schema and loads
    the rows of the same dump (`seed-data.sql`);
  - web: phone 384 x 762 (Galaxy A22 5G profile, 2.8125x, touch) and desktop 1280 x 900, light mode, Chrome of the hosted runner; each
    side served by PHP's built-in server on 127.0.0.1:18140 (one side at a time), its database put back to the seed before every capture
    run (`reset.sh`: a failed sign-in writes a row).

## What will be compared

### Web proof (pages): 20 states, 2 viewports, 40 results

[flow.json](../examples/invoicing/flow.json). Every state starts from a fresh browser; signed-in states sign in through the form first.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| login | the sign-in form | `/index.php/sessions/login`, signed out | the first page; a standalone layout |
| login-error | the sign-in form with the error | a wrong password, then the redirect | flash message after a redirect |
| signed-out-dashboard | the sign-in form | `/index.php/dashboard` signed out | the guard of every signed-in page |
| password-reset | the reset form | `/index.php/sessions/passwordreset` | a second standalone page |
| dashboard | totals, recent quotes and invoices, overdue | after sign-in | amounts per period from the frozen database clock |
| clients-active, clients-inactive | client lists | `clients/status/active`, `.../inactive` | list filters, the empty-ish list (one client) |
| client-view, client-view-nonascii | one client | `clients/view/1`, `clients/view/6` | details, invoices, payments; non-ASCII text |
| client-form-new, client-form-edit | the client form | `clients/form`, `clients/form/6` | country and language lists, filled values |
| client-form-invalid | the form with an error | a name that is taken, sent | the redirect back and its flash message |
| invoices-all, invoices-overdue | invoice lists | `invoices/status/all`, `.../overdue` | status labels, amounts, overdue on the frozen date |
| invoice-sent, invoice-paid | an invoice page | `invoices/view/2`, `invoices/view/1` | the item table, taxes, totals, read-only when paid |
| quotes-all, quote-approved | quotes | `quotes/status/all`, `quotes/view/2` | quote statuses and totals |
| payments | payment list | `payments/index` | payments with methods and notes |
| payment-form-invalid | the payment form with an error | an amount over the balance, sent | server-side validation of a payment |

### API proof (requests): 114 requests, the database, cookies and the access matrix

[codeigniter-vs-laravel.api.json](../../../examples/api-codeigniter-to-laravel/codeigniter-vs-laravel.api.json), replayed by
`rwa prove api` on OLD, NEW and OLD again. Requests are browser-shaped (form bodies, the CSRF cookie and field, the session cookie,
a browser `User-Agent`); responses are compared **as text, whitespace included**, after the standard normalisers, plus:

- **status and the headers** `content-type`, `location`, `cache-control`, `pragma`, `expires`, `x-frame-options`,
  `x-content-type-options`, `referrer-policy`;
- **cookies** (`normalise.cookies: true`): names and attributes of every `Set-Cookie` (`ip_session`, `ip_csrf_cookie`), values masked;
- **the database** through ten logical tables: users (password compared by bcrypt cost), clients, client notes, invoices with their
  amounts, invoice items with their amounts, payments, quotes with their totals, the sign-in log, and **the schema itself**: every
  column of every table with its type, nullability, default, key and extra (`information_schema.columns`), and every index by its
  name, uniqueness and columns (`information_schema.statistics`);
- **the access matrix**: every GET and POST of the list replayed as anonymous, the guest account and the administrator (writes
  isolated, one reset each), so a guard that lets someone through fails.

Both sides write links from the same `IP_URL` (`http://invoicing.test`); the application never reads the `Host` header (no
`HTTP_HOST` or `SERVER_NAME` under `application/`), so no proxy is needed. The CSRF token is a fixed 32-hex value sent as both the
cookie and the field: the application accepts any such value it finds in its cookie. Signed-out pages are requested with that cookie too, as
a browser has it after its first page (without it, every form carries a new random token).

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| signed out (14) | `/`, `/index.php`, the welcome page, sign-in, password reset, an unknown path; eight signed-in pages | GET, no session | redirects, the 404 page, the guard |
| sign-in (11) | no CSRF field (403), wrong password twice, unknown e-mail, empty form, the guest account and three of its pages, the administrator, the sign-in page when signed in | POST and GET | flash errors, the sign-in log, user types |
| dashboard (1) | the dashboard | GET, administrator | amounts from the frozen clock |
| clients (39) | the index redirect (two paths), four status filters (one unknown), six clients, three tabs, an unknown client, the form (new, two existing, unknown), the name search (JSON), create (empty name, bad e-mail, valid), the new client, a taken name and the form with its message, edit, deactivate, cancel, notes (save, empty, load), delete (no CSRF, by GET, valid), the list after | GET and POST | validation messages, redirects, JSON, the database rows |
| invoices (15) | the index redirect, six status filters, seven invoices, an unknown one | GET | amounts, taxes, statuses on the frozen date |
| quotes (13) | the index redirect, seven status filters, four quotes, an unknown one | GET | quote statuses and totals |
| payments (19) | the list (two paths), the form (new, existing, unknown), missing amount, more than the balance, no invoice, a payment, the invoice after it, the rest (the invoice becomes paid), the paid list, an edit (the balance moves), a delete, the invoices and lists after | GET and POST | the balance and status recalculation |
| sign-out (2) | logout, then the dashboard | GET | the session ends |

A/A runs (the original on both sides, the same lists; hosted, ubuntu-latest):

| Run | Result | What it showed |
| --- | --- | --- |
| web 50121033723 | stopped after the captures of one side | the sign-in works on both viewports (dashboard, lists and invoice pages signed in, the overdue date in red on the frozen date). The two invalid-form states stopped at the browser's own "Please fill out this field" prompt (the fields carry `required`), so they never reached the server: both now send a value the server refuses (a taken client name, an amount over the balance). The two builds of the job drew different random keys (guest links, password hashes), which led to `orig/fixed-keys.sql` |
| API 50121043068, 50123419888 | stopped before the replay | the request list changed: edits send the form's `is_update` field (without it the application treats an edit as a new client with a taken name), a taken name was added, and signed-out pages carry the CSRF cookie (a local replay of the original twice showed the sign-in form's token differing without it) |
| API 50124945060 | **pass, 199 of 199**, noise 0 of 114 | 114 requests, the ten tables, 75 rows of the access matrix, 30 isolated write trials (one reset each); the original against itself, two runs |
| web 50126638390 | **pass, 40 of 40**, 0 px | the 20 states on both viewports, the original built twice (the judge's build and the port job's), structure, pixels and console. The invalid states show the server's messages ("Client already exists!", "Payment amount cannot exceed invoice balance.") |

Reach, read from the exchanges of 50124945060 (not only "both sides agree"): sign-in leads to the dashboard (303, then 200); the guest
account is sent to `guest`, and every page it then asks for (`guest` too: it has no client) ends on the sign-in page; a POST without
the CSRF field answers 403; a client is created (303 to `clients/view/7`), a taken name is refused (303 back to the form with its message), a
client is deleted by POST and not by GET (404); a payment over the balance is refused (200, the form again), a valid one and the rest
are saved (303), and the invoice is then paid; an unknown client, invoice, quote or path answers 404.

## Pass criteria

- The pack is `verified` only when **both** proofs pass on hosted runners, dispatched from `main`, with **no waiver, no ignore rule,
  no hand-typed tolerance and no change to a comparator or threshold**:
  1. web: every one of the 40 results passes the structure check (default same-browser tolerances) and the replica check with the pixel
     budget equal to the original's noise floor (0 px while the original stays clean), and the console check (`pageChecks.console`): no
     error or exception the original does not have;
  2. API: verdict `pass` at `failOn: any` (no finding of any severity) on all 114 requests, the ten tables, the cookies and the access
     matrix; the noise floor (the original against itself in the same run) is 0.
- What whole-text equality asks of the port, said now: the same HTML byte for byte after normalising, whitespace included (PHP views
  and Blade trim lines differently); the original's own messages and mistakes, as they are (for example the 404 page of an unknown
  client, the 403 page of a missing CSRF field, the "Please enable Javascript" line); the same amounts to the cent after a payment.
- **No declared difference.** No normaliser beyond the standard ones.
- Seeded defects: at least 8 per proof, planted one at a time in the port after it passes, each a mistake the pack warns about (for
  example a lost flash message, a wrong rounding of a tax amount, a missing guard on a page, an overdue date compared with `<=`, a
  session cookie with other attributes, a status left unchanged after a full payment, a column default missing from a migration).
  Every one is reported as caught or missed; a miss is listed with its reason, never dropped.
- The numbers of the **first** complete run of each proof are kept as they are, before any fix; every place where the pack was wrong or
  silent goes into the port log with its evidence.
- No change to a comparator, a tolerance, the flow, the request list or this file after the port starts. A change found necessary is
  reported under "Amendments" as a deviation with its reason, and the proof is re-run.
- The port targets Laravel 13 (PHP 8.3, the shared image), written from this pack's files and the original's source only. It keeps
  the original's database (the `ip_` tables) and serves the original's compiled assets (with the placeholders) unchanged.

## Not compared

- Every module outside the six areas: products, tasks, projects, reports, settings, users (other than signing in), custom fields,
  e-mail templates, imports, uploads, recurring invoices, credit invoices, online payments and gateways, the client portal pages
  (`guest/`), the setup wizard (it runs once, in the build), e-invoicing (XML, Sumex).
- Writing invoices and quotes (their creation and the item editor through the AJAX endpoints): seeded once by the original, read by
  both. A new invoice gets a random `invoice_url_key` that differs on every run, and its edit screen is mostly JavaScript.
- PDFs (mPDF), e-mail (no mail is sent in the scope: the password reset request, which mails a random token, is not sent), the
  password reset itself.
- Scrolling below the first viewport, hover and focus, animations, dark mode; browsers other than Chrome; languages other than English
  (the only one in the repository: the others come from a translation service); performance.
- The front-end build itself: the port serves the original's compiled assets; moving them to Vite is described, not proven.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

### Correction 1, 18 December 2026: the "Reach" paragraph is wrong about deletes (no criterion, request or state changes)

The A/A "Reach" paragraph says "a client is deleted by POST and not by GET (404)". The second half holds; the first does not: in the
original a valid POST delete deletes nothing. CodeIgniter's CSRF check removes `_ip_csrf` from `$_POST` after it passes, and the
controller's own `ensure_valid_post_request()` then reads that field again, finds nothing, and answers 303 to `clients/index` with the
flash key `invalid_request` (the same for `payments/delete`). Found while porting (PORT-LOG.md entry 5, `keep.07`): the A/A run had
the 303 but the paragraph read it as a success. The port keeps the original's behaviour; the request list, the states and the pass
criteria are unchanged.
