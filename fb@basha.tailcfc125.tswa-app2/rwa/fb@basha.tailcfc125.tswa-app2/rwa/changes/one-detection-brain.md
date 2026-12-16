---
type: change
---
`rwa assess`, `rwa routes` and `rwa inventory` now pick their project with the same detectors as `rwa detect`, so they never disagree about a folder: a Nuxt app is Nuxt (never Vue), SvelteKit is SvelteKit, every detected stack (Spring, Go, Rust, ASP.NET, SwiftUI...) gets its own kind in `assess`, `assess --json` adds `project.frameworkId`, a Next.js project's `frameworkId` is `nextjs`, and `routes`/`inventory` name what they found and point at the right folder of a monorepo instead of guessing.
