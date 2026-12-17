---
when: phase=plan|scaffold, mode=api|web
level: must
check: review
evidence: docs/nextjs-to-laravel.md
---
# Choose the target shape

Decide once, before the first page, and write the choice and its reason in `MAPPING.md`.

| id | When the original | Target | Why |
|---|---|---|---|
| choose.01 | has mostly server components that render data, few `'use client'` files, forms that work without JavaScript | Laravel 12 + Blade + Vite, the original's CSS build copied | the HTML comes from the server on both sides; a server component becomes a Blade view with the same markup |
| choose.02 | has `'use client'` pages, SWR or React Query, `useActionState` forms, or a form inside `<Suspense>` | Laravel 12 + Inertia 2 + React 19, the original's components moved unchanged | rewriting client components in Blade changes the screens for no gain; only the data source and the action call change. The `saas-starter` proof uses this shape |
| choose.03 | mixes both | Inertia for the whole application | two rendering stacks in one port double the places a screen can drift |
| choose.04 | is either | keep the original's React, React DOM, Tailwind and component library versions exactly (`package.json` without ranges) | a minor version of a component library moves pixels; the proof compares at 0 px |

Blade (`choose.01`) is not proven yet: no server-rendered original has been ported with this pack. Say so in the report if you use it.
