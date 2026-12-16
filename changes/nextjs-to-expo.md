---
type: feature
---
New experimental pack `nextjs-to-expo` and sample `examples/nextjs-realworld-expo`: the front end of a Next.js 14 App Router app
(RealWorld "Conduit", MIT) ported to Expo Router and checked against the original with `rwa web capture` and `rwa web compare`
(logged-in states included), against the Express extraction of its back end. Mappings for routes, server components, data fetching,
forms, the NextAuth session, markdown, i18n and styling, each marked proven or docs-only. Docs: `docs/nextjs-to-expo.md`.
The proof is honest: the comparator and its tolerances are unchanged.
