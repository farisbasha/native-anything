---
type: fix
---
`rwa web capture` serves a multi-page static export the way a static host does: `/login` finds `login.html` or `login/index.html`, and a path that is not there gets the export's own `404.html` with status 404 (a single-page build without a `404.html` keeps the index.html fallback). Needed to prove Next.js `output: 'export'` ports.
