---
when: phase=port|fix, mode=web, area=state|data
level: should
check: review
evidence: https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/core/auth/services/user.service.ts
---
# State, services and RxJS

| id | Angular | React | Why |
|---|---|---|---|
| state.01 | `count = signal(0)`; `count.set(1)`; `count()` | `const [count, setCount] = useState(0)` | A signal read is a call; state is a plain value. |
| state.02 | `computed(() => a() + b())` | A plain expression in render, `useMemo` if costly | |
| state.03 | `effect(() => { ... })` | `useEffect` with the dependencies written out | An effect that only derives a value should be a render expression instead. |
| state.04 | `linkedSignal`, `resource()` / `httpResource()` | `useState` seeded from props; a data hook (TanStack Query, `use()`) | |
| state.05 | `ngOnInit` | `useEffect(fn, [])` | Strict Mode runs it twice in development. |
| state.06 | `ngOnChanges(changes)` | `useEffect` on the props that matter | The sample's `ArticleListComponent` resets paging when `config` changes. |
| state.07 | `ngOnDestroy`, `takeUntilDestroyed(destroyRef)` | The cleanup function of `useEffect` | |
| state.08 | `@Injectable({ providedIn: 'root' }) class UserService` | A module of functions plus a store (Zustand), or a context provider | A root service is a singleton: a module-level store is the same. |
| state.09 | Constructor injection / `inject(Token)` | Import the module, or `useContext` for scoped values | Use context when the original provides at component level. |
| state.10 | `HttpClient` + interceptors | `fetch` or axios with a thin wrapper | The sample's `apiInterceptor` (base URL), `tokenInterceptor` (auth header) and `errorInterceptor` (401 handling) become three lines in one `request()` helper. |
| state.11 | `BehaviorSubject<User \| null>` | A Zustand store field | `.asObservable()` consumers become selectors. |
| state.12 | `observable$ \| async` in a template | State filled by an effect, or a query hook | Unsubscribe in the cleanup. |
| state.13 | `combineLatest([a$, b$])` driving a view | Derive from the values in render; effect only for side effects | The sample's home page combines auth, params and query params: in React those are three hooks. |
| state.14 | `switchMap`, `debounceTime`, `distinctUntilChanged` | Keep RxJS if the stream is the point; otherwise `AbortController`, a debounced value hook, or TanStack Query | |
| state.15 | NgRx store (`createReducer`, `createEffect`, selectors) | Redux Toolkit: `createSlice`, `createAsyncThunk` or RTK Query, selectors | The concepts line up one to one. `@ngrx/signals` maps to Zustand. |
| state.16 | `localStorage` token service (the sample's `JwtService`) | Same key, same shape | The port reads sessions written by the original. |
| state.17 | Retry with backoff in a service | A small loop in an action, or TanStack Query `retry` | |
