---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/config/app.config.js
---
# Routing, data and services

ui-router 0.x to React Router; `$http`, `$q` and services to `fetch` and modules. From the ui-router 0.4 and
AngularJS `$http` documentation and the pinned sample.

| id | AngularJS | React | Why |
|---|---|---|---|
| routing.01 | `$locationProvider.html5Mode` off: addresses `#/path` (1.5) or `#!/path` (1.6+) | `createHashRouter` | Keep the hash form of the original: bookmarks and the flow's addresses use it. 1.6 changed the default prefix to `!`. |
| routing.02 | `$stateProvider.state('app', { abstract: true, templateUrl })` + `<div ui-view>` | A layout route with `<Outlet />` | Nested `ui-view` = nested routes. |
| routing.03 | `resolve: { article: ... }` on a state | Fetch before rendering the page: a route `loader`, or render nothing until the data is there | ui-router does not enter the state until every resolve settles; a page that renders first and fills in later shows a different first frame. |
| routing.04 | A rejected resolve, or `$state.go('app.home')` inside it (an auth guard) | A loader that `redirect`s, or `<Navigate>` | |
| routing.05 | `$urlRouterProvider.otherwise('/')` | A `*` route that redirects to `/` | An unknown address must land where the original lands. |
| routing.06 | `ui-sref="app.article({ slug: a.slug })"` | `<Link to={...}>` with the hash href | ui-sref writes `href="#/article/x"`. |
| routing.07 | `ui-sref-active="active"` | A computed class | It sets no `aria-current`; react-router's `NavLink` does. |
| routing.08 | `$state.go('app.register')` | `navigate('/register')` | |
| routing.09 | `$stateParams.slug` | `useParams()` | |
| routing.11 | A param inside a segment: `url: '/@:username'` | A route `/:at` whose loader checks that the segment starts with `@` and redirects to `/` otherwise | React Router 7 matches whole segments only: `matchPath('/@:username', '/@plumrx')` is `null` (checked on 7.18.8). That route also takes every one-segment unknown address, so `routing.05` must be tested with an address of two segments or more (seeded defect `otherwise-missing`). |
| http.01 | `$http({ url, method, data })` resolving to `res.data` | `fetch` + `res.json()` | `$http` rejects on any status outside 200-299 with the parsed body in `err.data`; reproduce that before porting the `.then(ok, err)` code. |
| http.02 | `$httpProvider.interceptors` (token header, 401 handler) | One fetch wrapper all calls go through | The interceptor's 401 branch (here a full page reload) is behaviour too. |
| http.03 | `$q.defer()` | `new Promise`, or `async`/`await` | `$q` callbacks run inside a digest; plain promises need a state update to re-render. |
| http.04 | A service (`.service('User', User)`) holding `this.current` that templates read | A context provider or a small store with subscribe | AngularJS re-renders every watcher after a digest; React only re-renders what reads changed state. |
| http.05 | `$window.localStorage[key]` | `localStorage.getItem(key)` | |
| http.06 | `$rootScope.$on('$stateChangeSuccess')` setting `pageTitle` | `useEffect` on the location that sets `document.title` | |
| http.07 | `$http({ params })` | Build the query with the keys sorted and `null`/`undefined` left out | `$http` sorts the keys; a different order is a different URL for a cache or a mock. |
