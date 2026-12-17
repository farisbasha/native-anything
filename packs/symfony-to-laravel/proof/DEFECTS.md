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

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| date-format | forms/i18n: post dates in the medium format instead of long | `resources/views/blog/_post.blade.php` | any check | caught (replica: 7 state(s), structure: 7 state(s)) |  |
| menu-active-lost | the active menu item is not marked | `resources/views/base.blade.php` | any check | caught (replica: 5 state(s), structure: 5 state(s)) |  |
| rtl-class-lost | is_rtl(): the Arabic body loses class rtl | `resources/views/base.blade.php` | any check | caught (replica: 1 state(s), structure: 1 state(s)) |  |
| edit-button-for-all | security.09: the post page shows Edit to every signed-in user | `resources/views/blog/post_show.blade.php` | any check | caught (replica: 1 state(s), structure: 1 state(s)) |  |
| length-message | forms.08: the comment length message from Laravel's own texts | `app/Http/Controllers/BlogController.php` | any check | caught (replica: 1 state(s), structure: 1 state(s)) |  |
| french-menu-english | i18n.01: the menu is not translated | `resources/views/base.blade.php` | any check | caught (replica: 2 state(s), structure: 2 state(s)) |  |
| live-checksum-key | twig.10: the Live Component signs with another key | `app/Http/Controllers/LiveComponentController.php` | any check | missed (nothing) | The port signs and checks with the same wrong key, so the search still works; the checksum is an attribute the screenshot and the element tree do not show. Expected caught when planted: the expectation was wrong. The API proof compares the page text and the component's answer. |
| unique-title-silent | forms.08: a taken title is accepted | `app/Forms/PostForm.php` | any check | caught (replica: 1 state(s), structure: 1 state(s)) |  |
| partial-indent | twig.01: views left-trimmed again (indentation only) | `app/View/KeepWhitespaceEngine.php` | none (expected miss) | missed (nothing) | HTML whitespace between tags collapses in the browser: the page looks and is structured the same. The API proof compares the text and catches it. |
| icon-attr-order | twig.08: icon attributes in another order | `app/Support/Icons.php` | none (expected miss) | caught (replica: 27 state(s), structure: 27 state(s)) | Not a miss. The patch did more than reorder: the SVG file's own `width`/`height` (1em) now win over the configured 1.2em, so every icon is smaller. Kept as planted. |

## API proof

API_SECTION
