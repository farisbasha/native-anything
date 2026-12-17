# Planted defects

The FastAPI port with the four patches of [../../planted](../../planted) applied
(`PLANT=mail-to-wrong-person,comment-hard-delete,article-delete-without-owner-check,webhook-drops-slug`), replayed
against the unmodified Django app with `planted-bugs.api.json` (401 requests per side, no noise run).
Result: 403 of 454 items pass; 40 high, 26 medium, 1 low finding. Every defect is caught by the comparator that fits it:
mail and webhook sinks (wrong recipient, missing slug), database (hard-deleted comments, missing rows) and the
access matrix (another user may delete an article: "new opened a door").
