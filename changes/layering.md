---
type: internal
---
Core no longer imports from modes: shared result types moved to `src/core/types.ts`, the Expo scanner is injected into `assess`, `npm run lint` enforces the boundary, and `package.json` `exports` limits deep imports to `package.json` and `schema/*`.
