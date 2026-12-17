---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/nextjs-actions-vs-hono.api.json
---
# Behaviour of the original that the port keeps

| id | Behaviour | Request that shows it |
|---|---|---|
| keep.01 | Failures answer HTTP 200 with `{ success: false, error }` | `projects/add-name-too-long` |
| keep.02 | Actions wrapped in `try/catch` turn a redirect into `{ success: false, error: "Failed to ..." }` | `bad-cookie/create-transaction` |
| keep.03 | A malformed id in a download path is a 500 with a plain text body | `files/download-malformed-id` |
| keep.04 | The CSV export with no `fields` prints an empty header | `export/csv-unknown-field` |
| keep.05 | `addFieldAction` always makes a field with `isExtra: true`, so duplicate detection needs the standard fields from the seed | `transactions/create-duplicate` |
| keep.06 | A bad `total` makes zod throw from a transform, and the action answers "Failed to create transaction" | `transactions/create-bad-total` |

Report these to the owner. Change them as a separate, switchable step after the port matches.
