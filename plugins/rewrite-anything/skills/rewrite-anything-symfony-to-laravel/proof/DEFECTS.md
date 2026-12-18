# Planted defects

Small, realistic mistakes planted in a copy of the port one at a time, each one a rule of this pack broken on purpose; the
expectation was written before the run. Card: `harness/contrib/pack/4-prove.md`.

## Web proof

How it ran: locally on the maintainer's Mac on 17 December 2026 (macOS, PHP 8.3.29, headless Chrome), both applications local with the
server clock frozen (`libfaketime`), desktop 1280 x 900, all 27 states, judged against two captures of the original (noise floor
0 px) with the same comparators as the hosted proof: replica, structure and the console check. The unmodified port passes all 27
on that machine. Defect table and raw result: [defects/web-defects.json](../examples/symfony-demo/defects/web-defects.json),
[defects/web-defects-result.json](../examples/symfony-demo/defects/web-defects-result.json).

**8 of 10 caught.** Of the two misses one was expected (`partial-indent`); one was not (`live-checksum-key`). One expected miss was
caught for a reason other than the planted one (`icon-attr-order`).


## API proof

How it ran: the hosted workflow "API seeded defects (hosted)", run 50037989662 on the branch at `fea03323`, ubuntu runner, Docker;
`scripts/api-proof/mutants.mjs` with `--no-probes --noise-runs 0` (the workflow's default), one defect at a time, the port rebuilt and
restarted for each. The unmodified port first: no finding. Table: [rig/mutants.json](../../../examples/api-symfony-to-laravel/rig/mutants.json).

**11 of 12 caught; the one miss was expected before the run.**

## All planted defects

Runs: the web rows are from the local run described above, no run cited (nothing anyone else can open); the API rows are from
hosted run 50037989662.

| Proof | Id | Defect | Where | Expected finding | Result | Why missed | What it found |
|---|---|---|---|---|---|---|---|
| web | date-format | forms/i18n: post dates in the medium format instead of long | `resources/views/blog/_post.blade.php` | any check | caught |  | replica: 7 state(s), structure: 7 state(s) |
| web | menu-active-lost | the active menu item is not marked | `resources/views/base.blade.php` | any check | caught |  | replica: 5 state(s), structure: 5 state(s) |
| web | rtl-class-lost | is_rtl(): the Arabic body loses class rtl | `resources/views/base.blade.php` | any check | caught |  | replica: 1 state(s), structure: 1 state(s) |
| web | edit-button-for-all | security.09: the post page shows Edit to every signed-in user | `resources/views/blog/post_show.blade.php` | any check | caught |  | replica: 1 state(s), structure: 1 state(s) |
| web | length-message | forms.08: the comment length message from Laravel's own texts | `app/Http/Controllers/BlogController.php` | any check | caught |  | replica: 1 state(s), structure: 1 state(s) |
| web | french-menu-english | i18n.01: the menu is not translated | `resources/views/base.blade.php` | any check | caught |  | replica: 2 state(s), structure: 2 state(s) |
| web | live-checksum-key | twig.10: the Live Component signs with another key | `app/Http/Controllers/LiveComponentController.php` | any check | missed | The port signs and checks with the same wrong key, so the search still works; the checksum is an attribute the screenshot and the element tree do not show. Expected caught when planted: the expectation was wrong. The API proof compares the page text and the component's answer. | nothing |
| web | unique-title-silent | forms.08: a taken title is accepted | `app/Forms/PostForm.php` | any check | caught |  | replica: 1 state(s), structure: 1 state(s) |
| web | partial-indent | twig.01: views left-trimmed again (indentation only) | `app/View/KeepWhitespaceEngine.php` | none (expected miss) | missed | HTML whitespace between tags collapses in the browser: the page looks and is structured the same. The API proof compares the text and catches it. | nothing |
| web | icon-attr-order | twig.08: icon attributes in another order | `app/Support/Icons.php` | none (expected miss) | caught | Not a miss. The patch did more than reorder: the SVG file's own `width`/`height` (1em) now win over the configured 1.2em, so every icon is smaller. Kept as planted. | replica: 27 state(s), structure: 27 state(s) |
| API | voter-any-author | security.09: the post voter lets any admin through | `app/Policies/PostPolicy.php` | any finding | caught |  | comments table: 6 rows (and 25 more findings) |
| API | session-every-page | security.01: the session cookie is sent on every response | `app/Http/Middleware/SymfonySession.php` | any finding | caught |  | Set-Cookie on 59 responses |
| API | plural-count-lost | i18n.01: the comment count loses its parameter | `resources/views/blog/post_show.blade.php` | any finding | caught |  | body text of 10 pages |
| API | flash-missing | keep.04 and the flash rules: no flash after creating a post | `app/Http/Controllers/Admin/BlogController.php` | any finding | caught |  | body text of 2 pages |
| API | bcrypt-cost-12 | security.11: new password hashes with cost 12 | `config/hashing.php` | any finding | caught |  | users.password: bcrypt13 vs bcrypt12 |
| API | fk-index-missing | orm.02: no index on comment.post_id | `database/migrations/2026_12_17_000000_create_symfony_demo_tables.php` | any finding | caught |  | indexes table: 1 row |
| API | csrf-origin-ignored | security.03: a foreign Origin is accepted | `app/Security/Csrf.php` | any finding | caught |  | a comment stored that the original refuses (27 findings) |
| API | redirect-302 | keep.04: a created post answers 302 instead of 303 | `app/Http/Controllers/Admin/BlogController.php` | any finding | caught |  | status 302 vs 303 |
| API | cache-not-private | http.03: pages that read the token stay no-cache | `app/Http/Middleware/CacheHeaders.php` | any finding | caught |  | Cache-Control on 121 responses |
| API | delete-token-unchecked | security.04: delete without checking the token | `app/Http/Controllers/Admin/BlogController.php` | any finding | caught |  | status 404 vs 303 (the post was deleted) |
| API | mail-to-commenter | events.01: the notification goes to the commenter | `app/Listeners/NotifyPostAuthor.php` | any finding | caught |  | mail recipient (11 findings) |
| API | remember-me-unsigned | security.07: the remember-me cookie is not signed | `app/Security/Security.php` | none (expected miss) | missed | Cookie values are masked and no request comes back with only a remember-me cookie; the corpus cannot see an unsigned cookie being accepted. Expected. | nothing |
