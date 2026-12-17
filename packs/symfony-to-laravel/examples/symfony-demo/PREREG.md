# Symfony Demo to Laravel: pre-registration

Written 17 December 2026, **before any line of the port exists**. The original was built and captured on a hosted runner (twice per
viewport, both viewports) and its request list was replayed against itself (the A/A run below) to choose the states and requests and to
check that each can be reached. No Laravel code was written or run against it.

This file fixes what the `symfony-to-laravel` pack will be judged on. It is the contract: the port is written after it is merged.

## Application

- [symfony/demo](https://github.com/symfony/demo) at `8095ee63132d06faf494026ccd51e5c539da03d7` (tag v2.9.0, committed 9 January 2026),
  the last release on Symfony 7 (the next tag, v3.0.0, moves to Symfony 8). MIT, licence file read (Copyright (c) 2015-present Fabien Potencier).
  About 2,600 stars, 1,670 forks; published by the Symfony project itself.
- Locked versions (from its `composer.lock`): Symfony 7.4.3 (framework, form, validator, translation, mailer), security-bundle 7.4.0,
  Doctrine ORM 3.6.0, Twig 3.22.2, Symfony UX Live Component 2.31.0, UX Icons 2.31.0, AssetMapper 7.4.3, league/commonmark 2.8.0.
  PHP 8.3 (the shared image below; the application asks for 8.2 or newer).
- Untouched in this repository: no pack, proof or port of it exists here. The `nextjs-to-laravel` design (docs/nextjs-to-laravel.md,
  merged in #315) ports a client-heavy Next.js application with Inertia and React and leaves the Blade shape "unproven until a
  server-rendered application is ported": this port is server-rendered Blade, so its Laravel rules (Blade, sessions, CSRF, forms,
  translations) are written once in `stacks/laravel` and shared with that pack rather than written twice.
- Candidates read and not chosen (none was built, captured or ported): `wallabag/wallabag` (MIT, 13k stars) runs on Symfony 5.4 and
  Doctrine ORM 2, outside the Symfony 6 or 7 brief; `Sylius/Sylius` (MIT, 8.6k stars) has about 4,900 PHP files, a framework of its
  own rather than one application; `bolt/core` (MIT, 590 stars) is a CMS on Symfony 6.4 with fewer users; `kimai/kimai` is AGPL-3.0
  and GitHub recognises no licence for `mautic/mautic` (not read further), so neither was considered.

What the application exercises, by area of the pack:

| Area | In the original |
| --- | --- |
| Routing | PHP attributes (`#[Route]`), a `/{_locale}` prefix on every route, requirements (`POSITIVE_INT`, `ASCII_SLUG`), two formats on one action (HTML and RSS), entity mapping in the path (`{slug:post}`, `{id:post}`), a preferred-locale redirect (event subscriber) |
| Doctrine | four entities (User, Post, Comment, Tag), a many-to-many, a paginator, a `MEMBER OF` filter, a search query, a unique slug |
| Twig | layout inheritance, includes, macros, a form theme (Bootstrap 5 plus two custom widgets), Markdown, ICU dates, an ESI fragment, UX Icons, one Live Component |
| Forms and validation | four form types, a repeated password, a data transformer (tags), a date-time picker, `UniqueEntity`, `Length`, `Count`, `Email`, `IsTrue`, `UserPassword`, messages in 30 languages |
| Security | form login, remember-me, logout with a token, `IsGranted` with a voter (`PostVoter`), a role hierarchy, the stateless same-origin CSRF of Symfony 7.2+ (`submit`, `authenticate`, `logout`) and one session token (`delete`) |
| Sessions, flash | flash messages after every write, the last user name and error after a failed sign-in, the session started only when needed |
| Translations | 30 enabled locales, XLIFF files with ICU messages, right-to-left for Arabic |
| Events, mail | `CommentCreatedEvent`, a subscriber that sends the post's author an e-mail |
| Console | `app:add-user`, `app:delete-user`, `app:list-users` |

## The two proofs

Both sides run the **same PHP image** (`php/Dockerfile`: PHP 8.3, ICU from Debian bookworm, `libfaketime`; base images pinned by
digest, the image built from that one Dockerfile in each job that needs it), so dates, plurals and
sorting come from the same libraries. Both sides read the application's own committed `data/database.sqlite` (the original directly; the
port loads the same rows after building its own schema with Laravel migrations). The server clock is frozen at 2026-06-01 12:00:00 UTC
on both sides (`libfaketime`): the original prints "now" in a new post's date field, the footer year and an HTML comment. Configuration
of the original comes only from environment variables (`APP_ENV=prod`, `APP_SECRET`, `MAILER_DSN`); `build-original.sh` checks that
the checkout is clean. The one added file is the router script of PHP's built-in server (`public/.rwa-router.php`), outside the
application's code.

### Web proof (pages): 27 states, 2 viewports, 54 results

[flow.json](flow.json): phone 384 x 762 (2.8125x, touch) and desktop 1280 x 900, both sides started on their own server
(`originalServer`, `portServer`). Every state starts from a fresh browser. **No state writes to the database** (states run four times
on one server without a reset): sign-ins write nothing in this application (checked: the database file is byte-identical after two
remembered sign-ins and a failed one), and the invalid submissions are refused before saving.

| State | Reached by |
| --- | --- |
| home, blog, blog-page-2, blog-tag, post | page load, signed out |
| search, search-typed | page load; typing "lorem" (the Live Component re-renders over its own endpoint) |
| login, login-error | page load; a wrong password, then the page the redirect ends on |
| not-found | an unknown post slug (the application's 404 page) |
| admin-signed-out | `/en/admin/post/` signed out, ends on the sign-in form |
| blog-fr, blog-ar | French; Arabic (right to left) |
| blog-signed-in, admin-index, admin-show, admin-new, admin-edit | signed in as `jane_admin` |
| admin-new-invalid | a taken title and a five-letter content: `UniqueEntity` and `Length` messages |
| admin-edit-forbidden | another author's post: the voter's 403 page |
| post-signed-in, comment-invalid, admin-as-user, profile, change-password, profile-invalid, change-password-invalid | signed in as `john_user`; a three-letter comment; the admin as a `ROLE_USER` (403); an e-mail address the browser accepts and the `Email` constraint refuses; a wrong current password and two different new ones |

The original against its second capture: **0 px in all 54** (hosted run 49972148323, ubuntu-latest, Chrome of the image).

### API proof (requests): 135 requests, the database, mail, cookies and the access matrix

[symfony-vs-laravel.api.json](../../../../examples/api-symfony-to-laravel/symfony-vs-laravel.api.json), replayed by `rwa prove api`
on OLD, NEW and OLD again. Every request is a real browser-shaped request (form bodies, `Origin`, the session cookie); responses are
whole HTML (or XML, or a Live Component fragment) compared **as text, whitespace included**, after the standard normalisers, plus:

- **status and the headers** `content-type`, `location`, `allow`, `cache-control`, `www-authenticate`;
- **cookies** (`normalise.cookies: true`): names and attributes of every `Set-Cookie`, values masked. The original sets `PHPSESSID`
  only when a session starts and `REMEMBERME` on a remembered sign-in; a port that sets a cookie on every page fails;
- **the database** through eight logical tables: users (password compared by bcrypt cost), posts, comments, tags, post tags, and
  **the schema itself**: per column its SQLite type affinity, nullability, primary key position and default (`pragma_table_info`);
  every index by its columns and uniqueness (`pragma_index_list`); every foreign key with its `ON DELETE` action
  (`pragma_foreign_key_list`). So "Eloquent with the same schema" is checked, not assumed. Declared type names (`VARCHAR(255)`,
  `CLOB`) and index names (`IDX_58A92E65F675F31B`) are not compared: SQLite enforces neither, and a Laravel migration cannot write
  Doctrine's names without raw SQL. Everything SQLite does enforce is compared;
- **mail**: the SMTP sink catches the notification that `CommentCreatedEvent` sends to the post's author;
- **the access matrix**: every GET and POST of the corpus replayed as anonymous, `john_user` and `tom_admin` (writes isolated, one
  reset each), so a voter or a firewall rule that lets someone through fails.

Both sides answer behind one nginx proxy that sends `Host: demo.test` (the original writes absolute URLs from the host), each on its
own address. The requests, by group (ids in the config, 135 in all):

| Group | Requests |
| --- | --- |
| Pages signed out | home (3, one with `Accept-Language: fr`: the preferred-locale redirect), blog list, pages 2, 9 (past the end) and 0 (refused by the requirement), tag filters (known, unknown), RSS (2), post (known, unknown, a slug the requirement refuses), search (2), the Live Component endpoint (its POST with a valid checksum, a tampered checksum, no `Accept`, and a GET it refuses with 405), login, an unknown locale, an unknown path |
| Translations | the blog list in all 29 other enabled locales; the post page and the sign-in page in de, fr, ar, ja, ru, zh_CN, pt_BR |
| Firewall | admin, new post, profile and a comment POST signed out |
| Sign-in | no `Origin` (refused), a foreign `Origin` (refused), a wrong password and the error on the next page, an unknown user, a `_target_path`, the remembered sign-in, the sign-in page when signed in |
| Admin (`jane_admin`) | every admin page, own and another author's post (voter), an unknown id; new post: invalid (taken title, short content), five tags, no date, a malformed date, no `Origin`, valid (flash, list, then the flash gone), "save and create new"; the new posts on the blog, their slug and the RSS; edit (own, flash; another author's); delete (bad token, another author's, valid with the token read from the page by a `match:` capture); profile (invalid, valid, flash); password (wrong, too short, valid, which signs out), the old and new password, logout with and without a `Referer` |
| Comments (`john_user`) | the admin refused (two), a comment too short, one with an `@` (the `IsTrue` spam rule), no `Origin`, an unknown post, a valid one in English and one in French (two mails), the post with the comment, a GET on the POST-only route |

A/A runs (the original on both addresses, the same config, OLD then NEW then OLD again; hosted, ubuntu-latest):

| Run | Result | What it showed |
| --- | --- | --- |
| 49973503220 | 1 query error, 3 pages differ | the schema query used `notnull` as a name (an SQLite keyword); the delete form's token was not captured (the run predates `match:` captures), so 3 pages differed. The Live Component requests were sent as GET (405): it re-renders by POST |
| 49976866947 | 0 counted findings, 1 noise | 135 requests on both sides; the eight tables equal (posts 30 to 31 after two creates and a delete, comments 150 to 147 after two new and the five of the deleted post, tags 9 to 11); 2 mails on each side; 84 rows in the access matrix. One request differs between the two runs of the original itself: `jane-admin-edit`, whose delete form carries a token Symfony scrambles on every render |

Reach, read from the exchanges of 49976866947 (not only "both sides agree"): sign-in leads to the signed-in pages (200, not a
redirect); the Live Component answers 200 with results, 400 to a tampered checksum, 404 without its `Accept` header and 405 to a GET;
delete with a bad token 303 (nothing deleted), another author's post 403, own post 303 and the post then 404; a post without a date
500 (the original's own error, see "What counts"); comment form errors 422.

After the second run, a `match:` capture of the delete token was added to every page that renders the delete form (`jane-admin-show`,
`jane-admin-edit`, `jane-edit-flash`), as it already was on `jane-delete-page`. It is not confirmed by a third A/A run: every proof
run replays the original twice and reports any request that differs between those two runs, so a remaining case shows there, and is
fixed in the request list (a deviation, recorded here), never by a waiver.

## What counts

The pack is `verified` only when **both** proofs pass on hosted runners, dispatched from `main`, with **no waiver, no ignore rule, no
hand-typed tolerance and no change to a comparator or threshold**:

1. web: every one of the 54 results passes the structure check (default same-browser tolerances) and the replica check with the pixel
   budget equal to the original's noise floor (0 px while the original stays clean); the console check (`pageChecks.console`): no error or
   exception the original does not have;
2. API: verdict `pass` at `failOn: any` (no finding of any severity) on all 135 requests, the eight tables, the mail, the cookies and
   the access matrix.

What whole-text equality asks of the port, said now so nobody is surprised later:

- the same HTML **byte for byte after normalising**, whitespace included: Twig and Blade trim lines differently, and that is expected
  to be the main source of findings; a text finding is one "body text differs" line per request, so the fix loop reads the raw bodies
  in `exchanges/` (or the web proof's element tree), not the finding summary;
- the wire format of the front-end libraries the pages use: the Live Component's `data-live-props-value` with an `@checksum` that
  matches the original's (same secret, same algorithm), the import map block, the `csrf-token` placeholder values that the stateless
  CSRF script replaces;
- the original's own behaviour, mistakes included: a post submitted with no date answers **500** in the original
  (`jane-new-no-date`: Symfony's property accessor refuses a null date); the port must answer the same, not repair it.

`verified` needs both the web and the API proof.

**One declared difference, and only this one.** The original shows its own source code in a hidden modal on most pages ("Show code":
the PHP controller and the Twig template that rendered the page, read from disk). The port shows *its* source (the Laravel controller and
the Blade view) in the same place; copying Symfony's code into the port would be wrong, and the text cannot be equal. The API proof
therefore uses one command normaliser, `normalisers/source-code.mjs`, applied to both sides alike, that replaces the text inside
`#sourceCodeModal <code>` and `.file-link` with a placeholder. It is listed in every report (`normalise.commands`). The modal is
closed in every web state; whether the element tree still contains its hidden text was checked in the original's 27 desktop trees of
run 49972148323: none contains a controller file name, so the web proof needs nothing.

Not counted: the front-end build. The port serves the original's compiled assets (`public/assets/`, built by AssetMapper and Sass from
the pinned commit) unchanged; moving them to Vite is a separate step the pack describes and does not prove here.

Seeded defects: at least 8 per proof, planted one at a time in the port after it passes, each a mistake the pack warns about (for
example a wrong voter, a session started on every page, a lost translation parameter, a missing flash, a bcrypt cost of 12, an index
missing from a migration). Every one is reported with caught or missed; a miss is listed with its reason, never dropped.

Console commands are checked outside the ledger: `cli-check.sh` runs `app:list-users`, `app:add-user` (valid, duplicate, invalid
e-mail, short password), `app:delete-user` (known, unknown) on both sides against fresh databases and compares exit codes, output and
the users table. Its result goes in the proof README, not in the ledger entry.

## Rules for the port

- The port targets Laravel 13 (13.48.0 was the newest release on 17 December 2026; it needs PHP 8.3, which the shared image has).
- Written from this pack's files and the application's source only.
- The numbers of the **first** complete run of each proof are kept as they are, before any fix. Every place where the pack was wrong or
  silent goes in the port log (`PORT-LOG.md`) with its evidence; a fix after the first run is allowed and logged with what it fixed.
- No change to a comparator, a tolerance, the flow, the request list or this file after the port starts. A change found necessary is
  reported here as a deviation with its reason, and the proof is re-run.

## Not measured

Scrolling below the first viewport, hover and focus, animations, dark mode; browsers other than Chrome; the remember-me cookie on a later
visit after the session ends; performance; the Symfony profiler and other `dev` tools; the HTTP cache and ESI through a reverse proxy
(the fragment is rendered inline, as in `php -S`); locales other than the 30 enabled ones; the `symfonycasts/sass-bundle` and
AssetMapper pipeline itself (see "Not counted").

## Amendments

17 December 2026, after the port was written and before any proof run: `rwa pack done` (#326) was merged after this file was
registered and reads sections by name. The sections below restate the registered text above under those names; they change
nothing. The registered text above this heading is unchanged.

## Application

- [symfony/demo](https://github.com/symfony/demo) at `8095ee63132d06faf494026ccd51e5c539da03d7` (v2.9.0, Symfony 7.4.3).
- Licence: MIT (licence file read at the pinned commit).

## What will be compared

| Proof | What | How many |
| --- | --- | --- |
| web | the states of `flow.json`, phone and desktop | 27 states, 54 results |
| API | the requests of `examples/api-symfony-to-laravel/symfony-vs-laravel.api.json` | 135 requests |
| API | the database through the logical tables, the schema included | 8 tables |
| API | mail, cookies, the access matrix (anonymous, `john_user`, `tom_admin`) | every request |

## Pass criteria

As registered under "What counts": every web result passes structure, replica at the original's noise floor and the console
check; the API proof reaches `pass` at `failOn: any`; no waiver, no ignore rule, no hand-typed tolerance. The one declared
difference is the "Show code" text, masked on both sides by `normalisers/source-code.mjs`. `verified` needs both proofs.

## Not compared

As registered under "Not measured": scrolling, hover, focus, animations, dark mode, browsers other than Chrome, a remember-me
visit after the session ends, performance, the profiler and other dev tools, the HTTP cache and ESI through a proxy, locales
outside the 30 enabled ones, and the front-end build (AssetMapper, Sass).

### Deviation 1, 17 December 2026: the JWT normaliser is off in the API proof

Found by the first hosted API preview of the port (run 50020543664: 226 of 227 items, no counted finding, verdict `fail` by one
"candidate"): the original's delete token is `hex.base64.base64` with a hex part of random length. When that part has 8 or more
characters, the built-in `tokens` normaliser turns the whole token into `<jwt>` before the captured-value masking runs; when it is
shorter, the capture masks it. Two runs of the original can therefore differ on the pages with the delete form (the noise floor
listed `jane-admin-edit` and `jane-edit-flash`). Shown with the judge's own functions on two recorded tokens (`<jwt>` against
`<delete_token_x>` with the normaliser on, the same text with it off).

Change: `"normalise": { "body": { "tokens": false } }` in `symfony-vs-laravel.api.json` (and the A/A config). The application has
no JWTs; the delete token is still masked, now always by its `match:` capture. Turning a mask off makes the comparison stricter,
not looser. Nothing else changes: the same requests, tables, checks and pass criteria.

