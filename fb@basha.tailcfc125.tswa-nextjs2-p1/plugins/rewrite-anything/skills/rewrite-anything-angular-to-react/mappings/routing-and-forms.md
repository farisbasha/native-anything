---
when: phase=port|fix, mode=web, area=navigation|routing|forms
level: should
check: review
evidence: https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/app.routes.ts
---
# Routing and forms

Checked on the Conduit port ([proof](../proof/README.md)): `BrowserRouter` with the sample's paths, `requireAuth` and the sign-in guard as wrapper
elements, the three forms as controlled inputs (no form library: three fields each), `queryParams` through `useSearchParams`.

| id | Angular | React | Why |
|---|---|---|---|
| routing.01 | `provideRouter(routes)`; `Routes` array | `createBrowserRouter(routes)` and `<RouterProvider>`, or `<BrowserRouter><Routes>` | Angular defaults to path routing, like `BrowserRouter`. Use `HashRouter` only if the original uses `withHashLocation()`. |
| routing.02 | `{ path: 'article/:slug', loadComponent: () => import('...') }` | `{ path: 'article/:slug', lazy: () => import('...') }` or `React.lazy` | The sample's default exports make this a one-line change. |
| routing.03 | `loadChildren` (feature route files) | Nested `children` in the route object | Flatten or keep the nesting; keep the final paths identical. |
| routing.04 | `path: ''`, `pathMatch: 'full'` | `index: true` | |
| routing.05 | `path: '**'` | `path: '*'` | |
| routing.06 | `redirectTo` | `<Navigate to replace />` | |
| routing.07 | `ActivatedRoute.params` / `paramMap` | `useParams()` | |
| routing.08 | `ActivatedRoute.queryParams` | `useSearchParams()` | The sample's home page reads `feed` and `page` this way. |
| routing.09 | `router.navigate(['/login'])` | `useNavigate()` | |
| routing.10 | `routerLink`, `routerLinkActive` | `<Link>` with a computed `active` class (starts with the link, or equals it with `exact`) | react-router's `NavLink` also sets `aria-current`, which Angular does not; the Conduit port uses a plain `Link` (check.05). |
| routing.11 | `canActivate: [guard]` (functional guard returning `UrlTree`) | A route `loader` that throws `redirect('/login')`, or a wrapper element returning `<Navigate />` | The sample's `requireAuth` and its inverse for `/login`. |
| routing.12 | `canDeactivate` | `useBlocker` | |
| routing.13 | `resolve` | A route `loader` | |
| routing.14 | `Title` service / route `title` | `document.title` in an effect, or the data router's `handle` | |
| routing.15 | Reactive forms: `FormBuilder`, `FormGroup`, `Validators` | react-hook-form (with `zod` for schemas) | `formControlName` becomes `register('name')`. |
| routing.16 | Template-driven forms: `ngModel` | Controlled inputs | |
| routing.17 | `form.valid`, `form.invalid`, `ngSubmit` | `formState.isValid`, `handleSubmit` | The sample disables the submit button on `invalid`; keep that. |
| routing.18 | Custom validators, async validators | Functions passed to `register` or a schema refinement | |
| routing.19 | `ErrorHandler` / the sample's `ListErrorsComponent` | A small component that renders the API's `errors` object | |
| routing.20 | Child routes with their own `<router-outlet>` (the profile page: `:username` and `:username/favorites`) | One route per path rendering the same page; the page picks the child from the URL and renders the host element of the child (`<app-profile-articles>`) after an empty `<router-outlet>` element | The outlet element is an empty node in the original's tree. |
| routing.21 | The page component's host element sits after `<router-outlet>` in `<app-root>` | `<router-outlet />` then the page's host element, inside each route element | Keeps the element order of the original. |
