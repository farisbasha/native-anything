---
when: phase=port|fix, area=http
level: must
check: G16
evidence: proof/PORT-LOG.md
---
# CodeIgniter's request cycle in Laravel: headers, cookies, sessions, CSRF, database

| id | CodeIgniter 3 | Laravel | Why |
|---|---|---|---|
| ci.01 | the CSRF cookie (`setcookie()`, before routing), then `session_start()` (session cookie and the `nocache` limiter headers), then the headers a controller queued with `set_header()`, sent only when a page is displayed | send them with PHP's own `setcookie()`, `session_start()` and `header()` in that order, and a response class whose `sendHeaders()` adds nothing from Symfony's header bag (`../../../examples/api-codeigniter-to-laravel/port/app/Ci/CiResponse.php`) | A redirect, a 404 or a 403 exits before the queued headers and keeps the session's `no-store` ones; Laravel's response adds a second `Cache-Control` (log 3). |
| ci.02 | the CSRF check runs for every POST before the router; a mismatch answers 403 and sets a new random cookie | one global middleware, not a route group (`../../../examples/api-codeigniter-to-laravel/port/app/Http/Middleware/CodeIgniterRequest.php`) | It also covers paths no route matches (log 4). |
| ci.03 | the files session driver sends `ip_session=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0` on destroy, `use_strict_mode` gives an unknown id a new one, the cookie is sent again on every XHR, flash data lives in `__ci_vars` | PHP native sessions with the same ini values, the deleted cookie sent after `session_destroy()`, flash as `_ci_init_vars()` (`../../../examples/api-codeigniter-to-laravel/port/app/Ci/Session.php`) | PHP's own handler sends no deleted cookie; the guard and logout differ without it (log 6). |
| ci.04 | mysqli returns strings, `SET NAMES utf8`, an init command that removes only the STRICT modes | `strict => null` with the same init command, `PDO::ATTR_STRINGIFY_FETCHES`, charset `utf8` (`../../../examples/api-codeigniter-to-laravel/port/config/database.php`) | Laravel's `strict => false` sets `NO_ENGINE_SUBSTITUTION` only, and PDO returns integers (log 7). |
| ci.05 | helpers are global functions (`trans()`, `site_url()`, ...) | load the original's helper file before Composer's autoloader in `public/index.php` and `artisan`, and render unexpected errors without Laravel's error pages (they call `__()`) | Laravel declares `trans()` only when none exists (log 2). |
| ci.06 | the schema is the original's setup SQL | keep the tables: a schema file loaded by a command of the port (`php artisan ip:schema`), not `migrate` | `migrate` adds a `migrations` table, which a schema comparison counts (log 8). |
| ci.07 | MariaDB keeps integer display widths (`int(1)`, `tinyint(2)`, `bigint(13)`) | a schema file made from a MySQL 8+ dump loses them: dump from MariaDB, or restore the declared widths from the setup SQL | `information_schema.columns.column_type` reports them on MariaDB (log 8). |
| ci.09 | a controller's own `echo` sends the headers with its first byte; with `output_buffering` off the headers queued with `set_header()` are dropped | send the queued headers only for output that goes through `_display()`; run the local loop with the rig's `output_buffering` | The rig's PHP image has no php.ini (buffering off), a local PHP often has 4096: three AJAX answers differed only on the rig (log 19). |
| ci.08 | `Form_validation`: rules only on a POST, callbacks first and also on an empty field, `trim` written back into `$_POST`, the English messages of `system/language/english/form_validation_lang.php` | a small port of the rules the pages use, reading CodeIgniter's message file from the built original (`../../../examples/api-codeigniter-to-laravel/port/app/Ci/FormValidation.php`) | Laravel's validator words and orders messages differently (log 13). |

Evidence: [PORT-LOG.md](../proof/PORT-LOG.md) entries 2 to 8, 13 and 19.
