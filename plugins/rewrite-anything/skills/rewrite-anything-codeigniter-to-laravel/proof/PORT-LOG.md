# Port log: an invoicing application, CodeIgniter 3 to Laravel 13

Written while porting, 18 December 2026, after the pre-registration was merged (#499). Every place where this pack (as merged:
`keep.*`, the checklists) or the Laravel stack rules were wrong or silent, in the order it was found, with what showed it and the
fix. The pack's rules (`mappings/`) are written from this log.

## How the port was checked while it was written

A local loop on the maintainer's Mac, not a proof: both applications on PHP 8.3 (Herd) under `libfaketime`, on one MySQL 9.5 server
with the clock frozen for the application's user, each side reset from the seed before every pass. The pre-registered request list
was replayed on each side with rwa's own replay engine and every response kept whole; a script compared them as the judge does (status,
the compared headers, cookie names and attributes, the body text), another the ten logical tables. A development aid: the numbers that
count are the hosted runs in [README.md](README.md).

## What I read

- This pack as merged: [PREREG.md](PREREG.md), [mappings/original-behaviour.md](../mappings/original-behaviour.md), the checklists.
- The Laravel stack: `stacks/laravel/ARRIVING.md` (setup.06 and setup.07), and the Symfony port of `symfony-to-laravel`
  (`examples/api-symfony-to-laravel/port`: the Blade engine without the left trim, the native-session middleware, the build scripts).
- The original at its pin: `application/core/` (Base, User and Admin controllers), `application/modules/{sessions,dashboard,clients,
  invoices,quotes,payments,layout,guest,welcome}`, `application/helpers/`, `application/config/{config,database,routes}.php`, the
  setup SQL, and the CodeIgniter fork it runs on (`vendor/pocketarc/codeigniter/system/`: Security, Session, Input, Output, Loader,
  Form_validation, the mysqli driver).

## First complete run

18 December 2026, the whole port written (every route, model and view of the scope), before any fix:

- the local compare: **88 match, 26 differ**
- differing: client-1 client-2 client-3 client-4 client-5 client-6 client-1-invoices client-1-quotes client-1-payments client-7 client-2-after-edit invoice-1 invoice-2 invoice-3 invoice-4 invoice-5 invoice-6 invoice-7 quote-1 quote-2 quote-3 quote-4 invoice-2-after-payment invoice-2-paid invoice-3-after-edit invoice-6-after-delete 
- the local table compare: **10 tables equal, 0 differ** (schema 305 columns, indexes 80, users 2, clients 7, client_notes 1,
  invoices 7, invoice_items 10, payments 5, quotes 4, login_log 2)

## Log

Each entry: what I expected, what happened, the fix, the evidence. Paths under `orig/` are the built original
(the pin `aaeea1e`), under `port/` the port (`examples/api-codeigniter-to-laravel/port`). `rec-*` are local recordings (not committed).

### 1. The local reference recording was older than the local seed (local loop, not the pack)

- Expected: `local/rec-old` is the original's answer to the current `local/seed.sql`.
- Happened: a fresh recording of the original (`record.mjs ... old`) differs from `rec-old` in 15 requests (invoice-1..7,
  quote-1..4, invoice-2-after-payment, invoice-2-paid, invoice-3-after-edit, invoice-6-after-delete), only in the guest link
  key: `rec-old` shows `6771b7c0...`, the seed has `a846eb07...` = `MD5('rwa-invoice-1')` (`orig/fixed-keys.sql`).
  `rec-old` (23:50) predates `mkseed.sh`'s last run (23:58), which applies the fixed keys; `seed-a.sql` still has the old key.
- Fix: a fresh reference `local/rec-orig`, recorded twice from the current seed (114 of 114 equal between the two); every
  number in this log is against `rec-orig`. `rec-old` is left as it was.
- Evidence: `python3 compare.py rec-old rec-orig` -> 99 match, 15 differ, all `url_key` / `invoice-guest-url`.

### 2. Laravel's global `trans()` and the original's `trans()` have the same name

- Expected: helpers kept as plain functions with the original's names (brief, step 4).
- Happened: `Illuminate/Foundation/helpers.php` declares `trans()` when none exists, and Composer loads the framework's files
  before the application's, so a `trans()` in an autoloaded helpers file is a fatal redeclaration.
- Fix: `port/app/helpers.php` is required before `vendor/autoload.php` in `public/index.php` and `artisan`; Laravel's then
  skips its own. Side effect: Laravel's own error pages call `__()` -> `trans($key, $replace)` with an array and fail; the
  port renders any unexpected exception as an empty 500 (PHP's answer to a fatal error with display_errors off), never
  Laravel's page (`port/bootstrap/app.php`).
- Evidence: first local runs, `storage/logs/laravel.log`: `trans(): Argument #2 ($id) must be of type ?string, array given
  ... Exceptions/views/500.blade.php`.

### 3. Every header goes out through PHP's own header()/setcookie(), in the original's order

- Expected: Laravel's response object can carry the original's headers.
- Happened: the compared headers come from three places in the original, in this order: CSRF `setcookie()` (Security, before
  routing), `session_start()` (the session cookie and the `nocache` limiter: `Cache-Control: no-store, no-cache,
  must-revalidate`, `Pragma: no-cache`, `Expires: Thu, 19 Nov 1981 08:52:00 GMT`), then `CI_Output::set_header()` lines that
  Admin_Controller queues (`orig/application/core/Admin_Controller.php:34-48`) and that are sent only when a page is displayed
  (`_display()`): a `redirect()`, `show_404()` or `show_error()` exits before, so those answers keep the session's nocache
  headers. Symfony's response adds its own `Cache-Control: no-cache, private` and would send a second Cache-Control line; the
  compared Set-Cookie list is ordered (CSRF cookie first).
- Fix: the port calls `setcookie()`, `session_start()` and `header()` itself in the same order; `App\Ci\CiResponse` overrides
  `sendHeaders()` to send only its own header lines (queued page headers or Location) and the status, nothing from Symfony's
  header bag; PHP adds its default `Content-Type: text/html; charset=UTF-8`, as for the original (also for the JSON answers,
  which the original prints with `echo`).
- Evidence: `rec-orig/client-delete.meta` (303, nocache from the session, no X-Frame-Options), `rec-orig/dashboard.meta`
  (`max-age=0`, `Expires: Sat, 26 Jul 1997 ...`), `rec-orig/root.meta` (Set-Cookie order csrf, session, session deleted).

### 4. The CSRF check runs before routing, and a 403 sets a new random cookie

- Expected (keep.02): the CSRF check is a middleware of the pages.
- Happened: `CI_Security::csrf_verify()` runs for every POST before the router (`orig/vendor/pocketarc/codeigniter/system/core/
  Security.php`, `csrf_verify`), so a POST without the field to any path, known or not, answers 403 with no session cookie; on
  a GET the cookie is set again with the cookie's own value when it is 32 hex characters, otherwise a new random one.
- Fix: the check is the port's only global middleware (`App\Http\Middleware\CodeIgniterRequest`, `App\Ci\Security`), not a
  route group, so it also covers paths no route matches.
- Evidence: `rec-orig/login-no-csrf.meta`, `rec-orig/client-delete-no-csrf.meta` (403, one `ip_csrf_cookie` with a random
  value, no `ip_session`).

### 5. A POST delete never deletes: verify_csrf_token() reads a field CodeIgniter already removed (PREREG "Reach" wrong; keep.06 silent)

- Expected (PREREG "Reach": "a client is deleted by POST and not by GET (404)"; keep.06 only says a GET answers 404, which
  holds): a valid POST deletes.
- Happened: `csrf_verify()` does `unset($_POST[$this->_csrf_token_name])` after a valid check; `ensure_valid_post_request()`
  then calls `verify_csrf_token()` (`orig/application/helpers/security_helper.php:197-230`), which reads
  `$CI->input->post('_ip_csrf')` -> NULL -> false. Every POST delete answers 303 to `<module>/index` (clients) or `payments`
  with the flash `invalid_request` (the language has no such line, so the key itself is shown) and deletes nothing.
- Fix: the port keeps it: `verify_csrf_token()` reads `$_POST` after the port's CSRF check removed the field.
- Evidence: `rec-orig/client-delete.meta` Location `.../clients/index` (the failure branch; success is `clients`);
  `rec-orig/clients-all-after.html` still links `clients/view/5` and shows `<span>invalid_request</span>`;
  `rec-orig/invoice-6-after-delete.html` shows the same flash and the payment is still in `ip_payments` (DB compare, 5 rows).

### 6. Sessions: CodeIgniter's files driver sends a "deleted" cookie on destroy; PHP's own handler does not

- Expected: PHP native sessions with the original's cookie attributes are enough.
- Happened: CI_Session's files driver calls `_cookie_destroy()` in `destroy()` when the session file exists (it always does
  once `session_start()` read it), so `session_destroy()` (the guard, `orig/application/core/User_Controller.php:30`) and
  `sess_destroy()` (logout) answer `ip_session=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0`. On a sign-in,
  `session_regenerate_id(true)` also destroys the old file, but PHP then sends the new session cookie and removes earlier
  `Set-Cookie: ip_session=` lines, so one cookie remains. CI also sets `use_strict_mode` (an unknown id gets a new one: a
  second `ip_session` cookie before the deleted one), `sid_length` 40, and sends the cookie again on every AJAX request
  whose cookie matches (`orig/vendor/pocketarc/codeigniter/system/libraries/Session/Session.php`, constructor).
- Fix: `App\Ci\Session` sets the same ini values, sends the deleted cookie itself after `session_destroy()`, re-sends the
  cookie on XHR, and keeps flash and temp data in `$_SESSION['__ci_vars']` exactly as `_ci_init_vars()`.
- Evidence: `rec-orig/dashboard-after-logout.meta` (csrf, new session, deleted), `rec-orig/client-name-query.meta` (XHR: the
  session cookie again), `rec-orig/dashboard.meta` (no session cookie).

### 7. Database connection: strings, utf8 and a non-strict sql_mode, as mysqli with stricton=false

- Expected: Laravel's MySQL defaults.
- Happened: the original's mysqli connection returns every value as a string, uses `utf8` / `utf8_general_ci`, and runs an
  init command that removes `STRICT_ALL_TABLES` / `STRICT_TRANS_TABLES` from the server's sql_mode and nothing else
  (`orig/application/config/database.php`, `system/database/drivers/mysqli/mysqli_driver.php:147-167`). Laravel's
  `strict => false` sets `sql_mode='NO_ENGINE_SUBSTITUTION'` (drops ONLY_FULL_GROUP_BY etc.), and PDO returns native ints.
- Fix: `port/config/database.php`: `strict => null`, the same init command, `PDO::ATTR_STRINGIFY_FETCHES`, charset utf8.
- Evidence: `SET SESSION sql_mode = REPLACE(...)` and `SET NAMES utf8` at the start of every connection in the MySQL general
  log of a replay of the original (local, `/tmp/sqlreq/*.sql`).

### 8. The schema without a `migrations` table

- Expected: Laravel's schema dump plus `migrate`.
- Happened: `migrate` loads `database/schema/mysql-schema.sql` with the `mysql` client and creates `migrations`, which the
  compared schema query (all tables of the database) would count.
- Fix: `php artisan ip:schema` (`port/app/Console/Commands/LoadSchema.php`) runs the CREATE TABLE statements of
  `database/schema/mysql-schema.sql` through PDO. The file is `mysqldump --no-data` of a freshly seeded original (MySQL 9.5),
  AUTO_INCREMENT counters and dump comments removed, and the MySQL-only table collation `utf8mb4_0900_ai_ci` dropped (it is
  MySQL's default for utf8mb4, and plain DDL is what the rig's MariaDB must accept); engines (`MyISAM` for 35 tables) and charsets kept as dumped.
  `local/side.sh` calls `ip:schema` instead of `migrate`.
- Second problem, found after the first run: MySQL 8+ drops integer display widths (`int(1)` is dumped as `int`), MariaDB keeps
  and reports them in `information_schema.columns.column_type`, which the judge compares. The original's setup SQL declares
  14 non-default widths (`orig/application/modules/setup/sql/000_1.0.0.sql:37,114,146,157,170,297,309,324,379,406`,
  `023_1.5.0.sql:63,77`; two of them dropped later in `006_1.2.0.sql:26-28`): on the rig the original would show `int(1)`,
  `int(2)`, `tinyint(2)`, `bigint(13)` where a dump-made file gives MariaDB's defaults `int(11)`, `tinyint(4)`,
  `bigint(20)`. The 12 surviving columns are written with their declared widths in the schema file (`ip_clients.client_active`
  and `client_gender`, `ip_invoice_groups.invoice_group_left_pad`, `ip_invoice_items.item_order`,
  `ip_invoice_tax_rates.include_item_tax`, `ip_invoices.invoice_status_id`, `ip_quote_items.item_order`,
  `ip_quote_tax_rates.include_item_tax`, `ip_quotes.quote_status_id`, `ip_users.user_type` and `user_gln`,
  `ip_versions.version_sql_errors`); MySQL 9.5 accepts and ignores them (local compare still equal). Rule for the pack: a
  schema file for a MariaDB rig must not come from a MySQL 8+ dump alone; restore the declared integer widths (or dump from
  MariaDB).
- Evidence: `dbcompare.py`, schema 305 columns and 80 indexes equal (MySQL 9.5). Not run on MariaDB 11.8 (none on this Mac):
  the widths are the only MySQL/MariaDB difference I found by reading the setup SQL (no FLOAT(M,D) or YEAR(4) survives; the
  `enum`, `decimal`, defaults and engines are written the same way in both).

### 9. Blade and PHP views: newlines after an echo

- Expected (setup.06): a Blade engine without the left trim is enough for whitespace.
- Happened: PHP eats one newline right after `?>`; Blade compiles `{{ x }}` / `{!! x !!}` followed by a newline into
  `<?php echo ...; ?>` + the newline twice, so the newline survives. Every `<?php echo x; ?>` (and `_trans()`, `_htmlsc()`, ...)
  at the end of a line in the original prints no newline. Blade directives (`@if`, `@foreach`, `@php ... @endphp`,
  `@include`) compile to a PHP block followed by the newline, which PHP eats, as in the original.
- Fix: in the port's views the line after such an echo is joined to it (the template shows the output's real whitespace,
  e.g. `{!! trans('save') !!}        </button>`); control structures stay on their own lines. Found by the first run:
  `rec-new1` quote-1..4 (an `_auto_link()` statement replaced by an echo kept its newline).
- Evidence: `orig/application/modules/quotes/views/view.php:334` and `rec-orig/quote-1.html` (`</script>                        </div>`).

### 10. Blade pitfalls when translating PHP views (no difference found by the compare once avoided)

- `{{-- comment --}}` on its own line leaves its newline in the output (comments are removed before the rest): no comment
  lines where the original has none.
- `@php(expr)` and `@php ... @endphp` in one file: `storePhpBlocks` (`/(?<!@)@php(.*?)@endphp/s`) swallows everything from
  `@php(` to the next `@endphp`; use one form per file.
- A directive right after a word character (`checked@endif`) is not compiled (`\B@`); a Blade comment does not help since
  comments are stripped first; use `<?php endif; ?>` there. A directive without arguments followed by `(` takes it as its
  arguments.
- Mixing `<?php } ?>` with a Blade-opened block is a parse error; a block opened inside `@php ... @endphp` is closed in raw
  PHP (`<?php } ?>`) and the brace count must skip strings and comments (a `"` inside a `//` comment broke a first draft).
- Evidence: `php artisan view:cache` then `php -l` on every compiled view (all 63 clean).

### 11. View-level CodeIgniter references with no Laravel equivalent (first run: 26 differ)

- `pager($url, 'mdl_invoices')` resolves the model by name on the CI instance (`orig/application/helpers/pager_helper.php`),
  and `clients/views/view.php` builds the name at run time (`'mdl_' . $what . 's'`): the port passes the model objects
  (`${'mdl_' . $what . 's'}`). First run: client-1..7 and the three tabs answered 500.
- `$this->session->__get('user_id')` (CI_Session's magic getter) in `invoices/views/view.php` and `quotes/views/view.php`:
  the port calls `userdata()`. First run: quote-1..4 answered 500.
- `$this->mdl_payments->form_value(...)` in `payments/views/modal_add_payment.php`, rendered on the invoice page: with HMVC,
  `$this->load->module('payments')` in `Invoices::view()` loads `mdl_payments` onto the main controller, so the view reads a
  fresh model (no form values). The port passes `Payments::make()`. First run: invoice-1..7 and the four "after" pages
  answered 500.
- Evidence: `local/first-compare.txt`, `port-dev/storage/logs/laravel.log` of the first run.

### 12. CodeIgniter's loader shares view variables; Layout::buffer() renders the partials first

- `$this->load->view()` keeps every variable it was given (`_ci_cached_vars`) for the views after it, and `Layout::buffer()`
  renders each listed view with the data of the ones before (`orig/application/modules/layout/controllers/Layout.php`). Blade
  `@include` passes the including view's variables, which gives the same values on the scoped pages; the controllers render
  the buffered partials in the original's order (`Clients::view`, `Invoices::view`, `Quotes::view`).

### 13. Form validation as CodeIgniter runs it

- Rules without a `rules` key are skipped; rules are set only on a POST; callbacks run first and also on an empty field;
  `trim` is PHP's function and its result goes back into `$_POST` (and the saved row); a callback that fails without
  `set_message()` gives "Unable to access an error message corresponding to your field name Payment.(validate_payment_amount)"
  (form_validation_error_message_not_set). The messages are CodeIgniter's English file
  (`system/language/english/form_validation_lang.php`), taken from the built original.
- Evidence: `rec-orig/payment-no-invoice.html:328-329`, `rec-orig/client-create-bad-email.html:336`.

### 14. Small things of the original kept as they are

- The welcome page is a `CI_Controller`: the settings are never loaded, so its asset links end in `?v=` (`rec-orig/welcome.html:23`).
- The sign-in failure flash and the IP counter: two `ip_login_log` rows per failed sign-in (`login_ip:<sha256 of the IP>`
  and the e-mail), `log_create_timestamp` from `date('c')` (`orig/application/modules/sessions/controllers/Sessions.php`).
- `Clients::form()`: `is_update` absent counts as 0, so a create checks the name and surname for duplicates (keep.04).
- AJAX controllers answer an empty 200 to a plain request before the session starts; a GET to any URL containing `delete`
  is a 404 before the session starts (`orig/application/core/Base_Controller.php:31-41`).

### 15. The access matrix keeps only the first endpoints for the guest and admin roles (judge config, silent in the pack)

- Expected: the matrix checks every endpoint as anon, guest and admin.
- Happened (local re-implementation of `wt/dist/src/modes/api/matrix/matrix.js` on both sides, `local/matrix.mjs`): each role
  signs in once after the reset, and a guarded page destroys the session it is refused to (entry 6). The guest role is
  refused at its first admin page (`GET /`), and the admin role at `GET /index.php/guest` (User_Controller type 2): from
  there on every cell of both roles is a 307 to the sign-in. Old and new agree on all 75 endpoints (10 isolated write
  endpoints, one reset each), so this is not a difference, but the matrix proves less than its row count suggests; a role
  per request (sign in again) or the guest pages last would keep it meaningful.
- Evidence: `/tmp/mx-old.json`, `/tmp/mx-new.json` (copied to `local/mx-old.json`, `local/mx-new.json`).

### 16. Not ported (outside the scope, kept out on purpose)

- The client portal (`guest/` pages with clients): a guest with clients gets a 404 from the port (the original renders
  `layout_guest`); the seed's guest has no client, which both answer with the 403 page "guest_account_denied".
- The password reset POSTs (`btn_reset`, `btn_new_password`; they mail a token) and the token page's new-password form
  submit: the port shows the reset form; the token link (GET) is ported.
- Custom fields (`print_field()` throws), e-invoicing (`get_einvoice_usage()` throws when the setting is on), the responsive
  item list (`show_responsive_itemlist`), stored invoice and quote passwords (`decrypt_password()` returns the stored value;
  the seed has none), `invoices/view_sumex`.
- The XSS filter of POST input is CodeIgniter's `xss_clean()` itself (`port/app/Ci/Xss.php`, MIT, unchanged): the corpus
  values pass through unchanged on both sides, so it is not exercised by the compare.

### 17. Raw headers and cookies, not only what the compare masks

- `compare.py` and the judge's `cookies.js` compare a cookie's name and attribute set (not Max-Age / Expires values). The raw
  `Set-Cookie` lines (value masked) and every response header except date/host/connection/x-powered-by (so including
  `x-_ip_csrf`) are identical for all 114 requests between `rec-orig` and `rec-new`.

### 18. What the rig needs from the port (for the build and start scripts, not written here)

- Start: `php artisan ip:schema` on the empty database, then the rows of `seed-data.sql` (the rig mounts it at
  `/seed/seed-data.sql`; the PHP image has no `mysql` client, so the start script needs one or a PHP/PDO loader), then
  `php -S 127.0.0.1:$PORT` in `public/` (as the original, no router script).
- `storage/` and `bootstrap/cache/` writable by the container's user (`docker run -u $(id -u)`); compiled views go to
  `storage/framework/views`.
- `app/helpers.php` is required before Composer's autoloader (entry 2): keep `public/index.php` and `artisan` as they are.
- The environment is the original's (`orig/env.sh`): `IP_URL`, `DB_HOSTNAME`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`/
  `DB_PASSWORD` (default `ip`), `COOKIE_SECURE`, `SESS_SAVE_PATH`, `ENCRYPTION_KEY`; no `.env` file.

### 19. The first hosted API run: headers lost after an echo, and one more integer width (hosted run 50162658233)

- Expected: the local loop's headers and schema are the rig's.
- Happened: 195 of 199. The three AJAX answers that the original prints with `echo` (`json_encode_ajax()`: the name search, saving
  a note, an empty note) had no `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and the session's `Cache-Control`
  and `Expires` in the original on the rig, but the port sent the Admin_Controller ones. PHP sends the headers with the first byte
  of output, and in the PHP image of the rig `output_buffering` is off (no php.ini), so the headers CodeIgniter's
  `_display()` sends later are dropped with a warning. The local PHP (Herd) has `output_buffering=4096`, which keeps them, so the
  local loop showed both sides with them. And `ip_users.user_all_clients` is `int(1)` on MariaDB (added by a later upgrade step,
  not in the setup SQL the widths of entry 8 came from).
- Fix: the port's echo path sends only the session's and PHP's own headers when `output_buffering` is off
  (`port/app/Http/Controllers/Controller.php` `echoed()`); `user_all_clients int(1)` in the schema file; the local loop now runs
  PHP with `-d output_buffering=0` (the original then answers like on the rig: 3 of 114 differ from the earlier local recording,
  the port matches it 114 of 114).
- Evidence: hosted run 50162658233, findings `response:client-name-query:header:x-frame-options` and `db:schema:column-value:type`
  (`{tbl=ip_users, col=user_all_clients}: "int(1)" vs "int(11)"`).

## Turned into rules

- ci.01: from entry 3
- ci.02: from entry 4
- ci.03: from entry 6
- ci.04: from entry 7
- ci.05: from entry 2
- ci.06: from entry 8
- ci.07: from entry 8
- ci.08: from entry 13
- view.01: from entry 9
- view.02: from entry 10
- view.03: from entry 11
- view.04: from entry 12
- view.05: from entry 9
- keep.07: from entry 5
- keep.08: from entry 14
- ci.09: from entry 19
- ci.07: also from entry 19

## Not turned into rules

- Entry 1: a stale local recording, a mistake of the local loop.
- Entry 15: the access matrix of the judge's config loses each role's session at its first refused page (listed under "Not covered"
  in README.md; the request list is fixed by the pre-registration).
- Entry 16: the parts of the original outside the scope, not ported.
- Entries 17 and 18: how the port was checked and what the rig needs; they are in the build and start scripts.

## Final numbers (local)

- `compare.py rec-orig rec-new`: **114 match, 0 differ**; a second recording `rec-new2` equals the first (114 of 114).
  Against the stale `rec-old` the same recording gives 99 match, 15 differ: the 15 guest-link keys of entry 1, nothing else.
- `dbcompare.py` after both replays: **10 tables equal, 0 differ** (schema 305 columns, 80 indexes).
- Access matrix (local re-implementation): 75 of 75 endpoints equal on every role.
- The 20 states of flow.json, browser-like (fresh cookies, the sign-in form posted with the page's own token, redirects
  followed, `local/flow.py`): **20 of 20** with the same HTML once the per-browser 32-hex token is masked; every asset the
  pages link (`/assets/...`) answers 200 from the port.
