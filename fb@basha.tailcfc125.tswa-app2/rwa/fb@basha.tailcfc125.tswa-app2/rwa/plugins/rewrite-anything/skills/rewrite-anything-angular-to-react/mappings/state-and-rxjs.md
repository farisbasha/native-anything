# State, services and RxJS

| Angular | React | Why |
|---|---|---|
| `count = signal(0)`; `count.set(1)`; `count()` | `const [count, setCount] = useState(0)` | A signal read is a call; state is a plain value. |
| `computed(() => a() + b())` | A plain expression in render, `useMemo` if costly | |
| `effect(() => { ... })` | `useEffect` with the dependencies written out | An effect that only derives a value should be a render expression instead. |
| `linkedSignal`, `resource()` / `httpResource()` | `useState` seeded from props; a data hook (TanStack Query, `use()`) | |
| `ngOnInit` | `useEffect(fn, [])` | Strict Mode runs it twice in development. |
| `ngOnChanges(changes)` | `useEffect` on the props that matter | The sample's `ArticleListComponent` resets paging when `config` changes. |
| `ngOnDestroy`, `takeUntilDestroyed(destroyRef)` | The cleanup function of `useEffect` | |
| `@Injectable({ providedIn: 'root' }) class UserService` | A module of functions plus a store (Zustand), or a context provider | A root service is a singleton: a module-level store is the same. |
| Constructor injection / `inject(Token)` | Import the module, or `useContext` for scoped values | Use context when the original provides at component level. |
| `HttpClient` + interceptors | `fetch` or axios with a thin wrapper | The sample's `apiInterceptor` (base URL), `tokenInterceptor` (auth header) and `errorInterceptor` (401 handling) become three lines in one `request()` helper. |
| `BehaviorSubject<User \| null>` | A Zustand store field | `.asObservable()` consumers become selectors. |
| `observable$ \| async` in a template | State filled by an effect, or a query hook | Unsubscribe in the cleanup. |
| `combineLatest([a$, b$])` driving a view | Derive from the values in render; effect only for side effects | The sample's home page combines auth, params and query params: in React those are three hooks. |
| `switchMap`, `debounceTime`, `distinctUntilChanged` | Keep RxJS if the stream is the point; otherwise `AbortController`, a debounced value hook, or TanStack Query | |
| NgRx store (`createReducer`, `createEffect`, selectors) | Redux Toolkit: `createSlice`, `createAsyncThunk` or RTK Query, selectors | The concepts line up one to one. `@ngrx/signals` maps to Zustand. |
| `localStorage` token service (the sample's `JwtService`) | Same key, same shape | The port reads sessions written by the original. |
| Retry with backoff in a service | A small loop in an action, or TanStack Query `retry` | |
