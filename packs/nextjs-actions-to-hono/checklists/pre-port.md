---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/rig/rig.sh
---
# Before the port

- pre-port.01 The original builds from its own Dockerfile and starts with an empty database
- pre-port.02 Every `"use server"` export is listed with the page path that imports it
- pre-port.03 The rig reads action ids from the build and writes them to a vars file; no id is typed by hand
- pre-port.04 Both services get their own public URL in the base-URL setting, and the same auth secret
- pre-port.05 Two users exist in both databases before the first request, inserted by SQL, with defaults made by the original's own function
- pre-port.06 One command resets both sides, including the upload folder and the auth rate limiter
- pre-port.07 The database mapping includes a query for the upload folder (path, size, hash)
