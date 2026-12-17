---
when: phase=port|fix, mode=api|web, area=routing|pages
level: must
check: review
evidence: examples/api-nextjs-to-laravel/port/routes/web.php
---
# Routes, layouts and pages

| id | Next.js | Laravel | Why |
|---|---|---|---|
| routing.01 | `app/**/page.tsx` | one `Route::get` per page in `routes/web.php`, a controller method that returns `Inertia::render('<page>', $props)` | route groups `(name)` add no path segment: `app/(dashboard)/pricing` is `/pricing` |
| routing.02 | nested `layout.tsx` files | the same components as Inertia layouts, outermost first (`resources/js/app.tsx` composes them per page) | a layout that is left out drops the header or the sidebar on that page only |
| routing.03 | the root `app/layout.tsx` (`<html>`, `<body>`, font class, metadata) | `resources/views/app.blade.php` with the same classes, title, description and favicon; the rest of the root layout (providers) stays a React layout | Inertia mounts inside `<body>`: the root element's classes must be in Blade |
| routing.04 | `not-found.tsx` | `Route::fallback` that renders the page with status 404 | Laravel's own 404 page has another look and a 404 with HTML that the structure check reads |
| routing.05 | `next/link`, `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`) | Vite aliases to two small shims over Inertia's `Link`, `router` and `usePage` (examples/api-nextjs-to-laravel/port/resources/js/shims) | the components then move without edits, and a later diff against the original stays small |
| routing.06 | a server component that fetches (database, Stripe) | the controller computes the same values and passes them as props; the component takes props instead of awaiting | the original rendered the result on the server: the port must not fetch it in the browser after the first paint |
| routing.07 | the SWR `fallback` the root layout fills on the server (`'/api/user': getUser()`) | Inertia shared props (`HandleInertiaRequests::share`) read by a root React layout that sets the same `fallback` | the first paint then has the data, as in the original; SWR still revalidates against the same route |
| routing.08 | `middleware.ts` with a `matcher` | a middleware attached to the page routes only, never to the route handlers the matcher excludes | a session refresh on `/api` adds a `Set-Cookie` the original never sends |
