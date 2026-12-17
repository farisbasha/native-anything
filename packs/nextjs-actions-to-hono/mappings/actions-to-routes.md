---
when: phase=plan|port, mode=api, area=routing
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/port/src/routes/api.ts
---
# Server actions to explicit routes

| id | Next.js | Hono | Evidence (request id, report line) |
|---|---|---|---|
| route.01 | `POST <page path>` with `Next-Action: <id>`, body `text/plain` JSON array of the action arguments | One route per action with a verb and a path (`POST /api/projects`, `PUT /api/projects/:code`, `DELETE /api/projects/:code`). The body is the one argument as JSON. | `projects/add`, `projects/edit`, `projects/delete`: both sides pass |
| route.02 | The action id changes with every build | The corpus reads ids from a vars file the rig writes from `server-reference-manifest.json` | `chain.varsFile` in the config; 40 ids written by `rig.sh up` |
| route.03 | The action answers a React Flight stream: row 0 points at the row with the return value | Answer the return value as JSON. `normalise.body.flight` decodes the original's stream, so the bodies compare. | `projects/add`: bodies equal after decoding. The one remaining difference is the content type, waived as `action-content-type` |
| route.04 | An action that takes `FormData` receives parts named `_1_<field>` and a root part `0` | Read the same field names from a multipart or JSON body | `transactions/create`, `profile/save-text` pass |
| route.05 | Failures come back as `{ success: false, error }` with HTTP 200 | Keep it. Do not turn them into 4xx. | `projects/add-name-too-long`, `projects/delete-missing`: status 200 on both |
| route.06 | `redirect()` inside an action answers 200 and the header `x-action-redirect: <url>;push` | Answer 200, the same header and body `null` | `bad-cookie/add-project`: status and header match |
| route.07 | An uncaught error answers 500 and a Flight error row with a digest only | Answer 500 and body `null` | `files/download-malformed-id` (a GET route, status 500 on both) |
| route.08 | GET routes (CSV export, download, preview, static file) are route handlers already | Same path, same query, same headers | `export/csv`, `files/download-own`, `files/preview-text`: pass |

Keep the original paths of GET routes. Give new paths only to actions.
