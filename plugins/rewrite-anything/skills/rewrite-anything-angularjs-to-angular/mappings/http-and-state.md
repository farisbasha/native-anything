---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/config/auth.interceptor.js
---
# HTTP, services and the digest

`$http`, interceptors and `$q` to `HttpClient`; the digest to signals and change detection. In Angular 22 `bootstrapApplication` provides zoneless
change detection and components are OnPush unless they say `changeDetection: ChangeDetectionStrategy.Eager`
(`getJitChangeDetectionDefaultForVersion` in `@angular/compiler`: Eager only for versions 1 to 21).

| id | AngularJS | Angular | Why |
|---|---|---|---|
| http.01 | `$http({ url, method, data }).then((res) => res.data)` | `firstValueFrom(http.get<T>(url))`, or keep the Observable | `HttpClient` returns the body already; there is no `res.data`. |
| http.02 | `err.data.errors` in a rejection handler | `(err as HttpErrorResponse).error.errors` | The parsed body of a failed call is under `error`. |
| http.03 | `$httpProvider.interceptors.push(fn)` with `request` and `responseError` | A functional `HttpInterceptorFn` in `provideHttpClient(withInterceptors([fn]))`; `req.clone({ setHeaders })`, `catchError` | An interceptor that is not listed there never runs: no token, the feed answers 401. |
| http.04 | `$http({ params })` | `HttpParams` built with the keys sorted and null and undefined left out | $httpParamSerializer sorts the keys; `HttpParams` keeps the order they were added in. |
| http.05 | `$q.defer()`, `$q.reject` | `async`/`await` or `firstValueFrom` | |
| http.06 | `$window.localStorage[key]` | `window.localStorage[key]` in an injectable | |
| state.01 | A field a template reads, set in a callback (`this.tags = tags`) | A `signal`, set with `.set()` | The digest redrew every binding after a callback. An OnPush component is redrawn only when a signal it reads, an input, an event in it or `markForCheck` marks it: a plain field set after a request is not drawn (defect plain-field-not-signal). |
| state.02 | A service field read by many templates (`User.current`) | A `signal` in the injectable | Every template and `computed` that reads it follows. |
| state.03 | A value read once in the constructor (`listConfig.type` from `User.current`) | Read it once, in the constructor or a field initializer | A `computed` would follow later changes the original never saw. |
