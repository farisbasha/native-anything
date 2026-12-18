# Planted defects

Small, realistic mistakes planted in a copy of the port one at a time. Card: `harness/contrib/pack/4-prove.md`. The defect lists
(`examples/invoicing/defects/web-defects.json`, `examples/api-codeigniter-to-laravel/rig/mutants.json`) were committed before the runs;
an expected result per defect was **not** written down before them, so every miss below is explained after the run, not predicted.

## Web proof

How it ran: the hosted workflow "Web seeded defects (hosted)", run 50176897577 on the branch, ubuntu runner, Docker, desktop
1280 x 900, all 20 states, the original built and captured once, each defect built and captured twice, judged by the proof's own
comparators (structure, replica at the original's noise floor, console). The unmodified port passed first (baseline row). Raw
result: [web-defects-result.tsv](../examples/invoicing/defects/web-defects-result.tsv).

**6 of 10 caught.** The four misses change nothing a browser shows for this seed: whitespace (two), an element id, and a
date shift the seed's due dates do not reach. The API proof compares the same pages as text, so the whitespace defects are its job.

## API proof

How it ran: the hosted workflow "API seeded defects (hosted)", run 50182225189 on the branch, ubuntu runner, Docker,
`rwa prove api --no-probes --noise-runs 0`; the unmodified port first (no finding). Raw result:
[mutants-result.json](../../../examples/api-codeigniter-to-laravel/results/mutants-result.json).

**11 of 12 caught.** The one miss (`overdue-today`) is a gap of the seed, not of the comparators: no invoice is due on the
frozen date.

## All planted defects

Runs: the web rows are from hosted run 50176897577, the API rows from hosted run 50182225189 (both described above).

| Proof | Id | Defect | Where | Expected finding | Result | Why missed | What it found |
|---|---|---|---|---|---|---|---|
| web | currency-no-separator | format_currency(): amounts without the thousands separator | `app/helpers.php` | any check | caught |  | structure: fail, replica: fail |
| web | date-format-iso | date_from_mysql(): dates in ISO form instead of the date_format setting | `app/helpers.php` | any check | caught |  | structure: fail, replica: fail |
| web | flash-not-shown | keep.03: the sign-in error flash is never shown | `resources/views/layout/alerts.blade.php` | any check | caught |  | structure: fail, replica: fail |
| web | overdue-not-red | the overdue invoice loses its red class in the invoice list | `resources/views/invoices/partial_invoice_table.blade.php` | any check | caught |  | structure: fail, replica: fail |
| web | status-label-class-lost | invoice status labels lose their colour class | `resources/views/invoices/partial_invoice_table.blade.php` | any check | caught |  | replica: fail |
| web | left-trim-views | view.05: Laravel's own Blade engine (every included view left-trimmed) | `app/Providers/AppServiceProvider.php` | any check | missed | whitespace between tags renders the same: the web proof compares the rendered tree and pixels, not the HTML text (the API proof compares the text) |  |
| web | client-active-swapped | the client list shows Yes and No the other way round | `resources/views/clients/partial_client_table.blade.php` | any check | caught |  | structure: fail, replica: fail |
| web | navbar-collapse-id | view: the navbar's collapse target id differs (the phone menu no longer opens) | `resources/views/layout/includes/navbar.blade.php` | any check | missed | the id is not in the compared element tree and no state opens the phone menu |  |
| web | echo-newline-kept | view.01: an echo at the end of a line keeps its newline (the dashboard totals) | `resources/views/dashboard/index.blade.php` | any check | missed | a newline between two tags changes nothing on screen (see left-trim-views) |  |
| web | dashboard-sql-clock | the dashboard's overdue total read with the PHP clock off by a day | `app/Models/Invoices.php` | any check | missed | the seed has no invoice due on 1 or 2 June 2026, so one day changes no overdue flag |  |
| api | redirect-302 | keep.01: a redirect after a POST answers 302 instead of 303 | `app/Ci/CiExit.php` | any finding | caught |  | 16 finding(s), e.g. POST /index.php/clients/form returns 302 on port; original returns 303 |
| api | csrf-unchecked | keep.02, ci.02: a POST without the CSRF field is accepted | `app/Ci/Security.php` | any finding | caught |  | 27 finding(s), e.g. POST /index.php/clients/ajax/load_client_notes anonymously: original denied (403), port allowed (303) - NEW OP |
| api | csrf-cookie-lax | ci.01: the CSRF cookie with SameSite=Lax instead of Strict | `app/Ci/Security.php` | any finding | caught |  | 114 finding(s), e.g. GET /index.php/clients/status/active: cookie ip_csrf_cookie attributes differ: port [HttpOnly; SameSite=lax; P |
| api | overpayment-allowed | payments: a payment over the invoice balance is accepted (validate_payment_amount) | `app/Models/Payments.php` | any finding | caught |  | 17 finding(s), e.g. payments: 1 row(s) stored by port that original does not store |
| api | paid-status-not-set | payments: an invoice paid in full stays sent (Mdl_payments::save) | `app/Models/Payments.php` | any finding | caught |  | 4 finding(s), e.g. invoices.is_read_only: stored value differs for 1 row(s), e.g. {invoice_number=2}: "1" vs null |
| api | paid-from-last-payment | payments: the invoice's paid amount is its newest payment, not the sum (Mdl_invoice_amounts::calculate) | `app/Models/InvoiceAmounts.php` | any finding | caught |  | 7 finding(s), e.g. invoices.invoice_balance: stored value differs for 1 row(s), e.g. {invoice_number=2}: "0.00" vs "600.00" |
| api | duplicate-flash-lost | keep.04: a taken client name redirects without its message | `app/Http/Controllers/Clients.php` | any finding | caught |  | 1 finding(s), e.g. GET /index.php/clients/form: body text differs ("<!DOCTYPE html>

<!--[if lt IE 7]>
<html class="no-js ie6 ol. |
| api | login-log-missing | keep.03: a failed sign-in writes no row to ip_login_log | `app/Http/Controllers/Sessions.php` | any finding | caught |  | 1 finding(s), e.g. login_log: 2 row(s) stored by original are not stored by port after the same requests |
| api | guest-as-admin | keep.05: the administrator guard also lets a guest in | `app/Http/Controllers/AdminController.php` | any finding | caught |  | 36 finding(s), e.g. GET /index.php/clients/status/active: port does not set cookie ip_session, original sets it [HttpOnly; SameSit |
| api | overdue-today | dashboard and lists: an invoice due today counts as overdue (is_overdue) | `app/Models/Invoices.php` | any finding | missed | the seed has no invoice due on the frozen date (1 June 2026): every due date is either past (20 May) or later (3 June on), so `>= 0` and `> 0` agree |  |
| api | schema-default-lost | ci.06, ci.07: ip_clients.client_active loses its default | `database/schema/mysql-schema.sql` | any finding | caught |  | 1 finding(s), e.g. schema.dflt: stored value differs for 1 row(s), e.g. {tbl=ip_clients, col=client_active}: "1" vs "" |
| api | admin-headers-dropped | ci.01: the administrator pages lose X-Frame-Options | `app/Http/Controllers/AdminController.php` | any finding | caught |  | 63 finding(s), e.g. GET /index.php/clients/view/1/invoices: header x-frame-options is "(absent)" on port, "SAMEORIGIN" on original |
