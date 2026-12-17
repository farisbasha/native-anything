---
type: change
---
The tennis-shop port (react-vite-to-nextjs) uses zod 4.6.7, @hookform/resolvers 5 and uuid 11.1.1 (the original keeps its pinned versions). Its forms keep zod 3's validation wording through a small adapter (`port/src/lib/zod.mjs`) with a unit test. Closes the Dependabot alerts for zod below 4.6.6 and uuid below 11.1.1.
