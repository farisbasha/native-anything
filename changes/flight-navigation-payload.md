---
type: fix
---
Flight decoder: the page payload Next.js 15.6 sends with a redirect (`{b, f, S}`, no action result) reads as `null`, so a redirect-only server action no longer differs from itself between two runs.
