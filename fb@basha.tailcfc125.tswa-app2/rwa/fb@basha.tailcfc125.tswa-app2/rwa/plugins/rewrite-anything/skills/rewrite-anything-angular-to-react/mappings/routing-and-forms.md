# Routing and forms

| Angular | React | Why |
|---|---|---|
| `provideRouter(routes)`; `Routes` array | `createBrowserRouter(routes)` and `<RouterProvider>`, or `<BrowserRouter><Routes>` | Angular defaults to path routing, like `BrowserRouter`. Use `HashRouter` only if the original uses `withHashLocation()`. |
| `{ path: 'article/:slug', loadComponent: () => import('...') }` | `{ path: 'article/:slug', lazy: () => import('...') }` or `React.lazy` | The sample's default exports make this a one-line change. |
| `loadChildren` (feature route files) | Nested `children` in the route object | Flatten or keep the nesting; keep the final paths identical. |
| `path: ''`, `pathMatch: 'full'` | `index: true` | |
| `path: '**'` | `path: '*'` | |
| `redirectTo` | `<Navigate to replace />` | |
| `ActivatedRoute.params` / `paramMap` | `useParams()` | |
| `ActivatedRoute.queryParams` | `useSearchParams()` | The sample's home page reads `feed` and `page` this way. |
| `router.navigate(['/login'])` | `useNavigate()` | |
| `routerLink`, `routerLinkActive` | `<Link>`, `<NavLink>` | Pass `end` for exact matches. |
| `canActivate: [guard]` (functional guard returning `UrlTree`) | A route `loader` that throws `redirect('/login')`, or a wrapper element returning `<Navigate />` | The sample's `requireAuth` and its inverse for `/login`. |
| `canDeactivate` | `useBlocker` | |
| `resolve` | A route `loader` | |
| `Title` service / route `title` | `document.title` in an effect, or the data router's `handle` | |
| Reactive forms: `FormBuilder`, `FormGroup`, `Validators` | react-hook-form (with `zod` for schemas) | `formControlName` becomes `register('name')`. |
| Template-driven forms: `ngModel` | Controlled inputs | |
| `form.valid`, `form.invalid`, `ngSubmit` | `formState.isValid`, `handleSubmit` | The sample disables the submit button on `invalid`; keep that. |
| Custom validators, async validators | Functions passed to `register` or a schema refinement | |
| `ErrorHandler` / the sample's `ListErrorsComponent` | A small component that renders the API's `errors` object | |
