---
when: phase=port|fix, mode=api, area=uploads
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/port/src/actions/files.ts
---
# Uploads and multipart bodies

| id | Original | Hono | Evidence (request id, report line) |
|---|---|---|---|
| upload.01 | `FormData` with `File` objects goes to the action; the action writes bytes under `UPLOAD_PATH/<email>/unsorted/<uuid>.<ext>` | Read the same multipart field, copy the action, keep the path scheme | `files/upload-single`: the `uploaded_files` table (path, size, hash) matches |
| upload.02 | The judge sends a server action's multipart body in React's encoding: parts `_1_<field>`, and the root part `0` last | Hono takes plain field names. Give the original side its own `form` with `trailingFields`. | `transactions/create`; the root part must follow the file parts |
| upload.03 | Several files in one call | Loop over `formData.getAll(field)` | `files/upload-multiple` |
| upload.04 | An empty file is accepted; no file field gives a failure answer | Keep both | `files/upload-empty-file`, `files/upload-none` |
| upload.05 | The stored name keeps the extension and the case of the upload | Do not lower-case or strip | planted defects `upload-loses-extension`, `upload-filename-uppercased` |
| upload.06 | The stored bytes are the uploaded bytes | Do not trim or re-encode | planted defect `upload-drops-last-byte` |
| upload.07 | A file row is owned by one user; download and preview check it | Keep the owner check | `files/download-other-user`, planted defect `download-any-owner` |
| upload.08 | Avatar and logo are resized with `sharp` and saved under the user's folder | Same call, same size limit | `profile/avatar-and-logo`, `profile/avatar-not-an-image` |

Upload bytes are not in the database. Add a mapping query that lists the folder (path with the uuid masked, size, SHA-256).
