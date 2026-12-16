---
when: phase=fix, mode=api
---
# API mode: fix

## api.fix.01 Fix status before body
- level: should
- check: review

When a status differs, the status finding carries both bodies. Fix the status first; body findings on the same request often go with it.

## api.fix.02 Quote the original handler line that explains the behaviour
- level: must
- check: G12

Before changing the port, read OLD's handler for the failing request in `exchanges/old.jsonl` and the code, and quote the line that explains the behaviour in the `note` of the mapping row.
Do: `"note": "OLD treats limit=0 as no limit: routes/articles.js 'const limit = Number(q.limit) || 20'"`.
Don't: change the port from the finding text alone.
Why: the quote shows the fix follows the original, not a guess.

## api.fix.03 Keep the statement order of a handler
- level: should
- check: review

A malformed request gets the error of the first check that fails. Keep validation, auth and lookup in the original's order.

## api.fix.04 Restart NEW after each change
- level: must
- check: G15

Rebuild and restart the port before the next run.
Do: let `rwa prove` start NEW from its `start` and `reset` commands.
Don't: prove against a NEW process that still runs the old code.
Why: a stale process makes a fix look like it did nothing.

## api.fix.05 Reproduce the original's lax behaviour
- level: should
- check: review

Where the original accepts any content type, answers 500 with the error message or returns its own 404 page, reproduce it. List a stricter version under `intended_differences`; K6 applies.
