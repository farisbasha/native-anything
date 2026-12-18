---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/config/app.config.js
---
# Routing

ui-router 0.x states to the Angular `Router`. From the ui-router 0.4 docs, the pinned sample and the router of Angular 22.3.

| id | AngularJS | Angular | Why |
|---|---|---|---|
| routing.01 | No `html5Mode`: addresses `#/path` | `provideRouter(routes, withHashLocation())` | Bookmarks and the flow's addresses keep working. |
| routing.02 | An abstract parent state with `templateUrl` and `<div ui-view>` | The layout component holding `<router-outlet>`, child routes under it | The routed component is inserted after the outlet element, not inside it (check.05). |
| routing.03 | `resolve: { article: ... }` injected into the controller | A `ResolveFn` in `resolve`, read as an `input()` with `withComponentInputBinding()` | The state is not entered until every resolve settles; a component that fetches after it is drawn shows other first frames. |
| routing.04 | A child state reading the parent's resolve (`profile` in `app.profile.main`) | `withRouterConfig({ paramsInheritanceStrategy: 'always' })` | So the child's component input gets the parent's resolved data. Not tested without the option: the default may already pass it to an empty-path child. |
| routing.05 | A resolve that fails with `$state.go('app.home')` | Return `new RedirectCommand(router.parseUrl('/'))` from the resolver | A rejected resolver cancels the navigation instead of going home (not exercised: the flow has no failing resolve). |
| routing.06 | `resolve: { auth: User.ensureAuthIs(true) }` | A `CanActivateFn` that returns `true` or a `UrlTree` | It decides whether the page opens; a guard does that before the resolvers run. |
| routing.07 | `$urlRouterProvider.otherwise('/')` | `{ path: '**', redirectTo: '' }` last | Test it with an address of several segments (routing.08). |
| routing.08 | A parameter inside a segment: `url: '/@:username'` | A `matcher` that takes the first segment when it starts with `@` | A route `path` matches whole segments only. |
| routing.09 | `ui-sref="app.article({ slug: a.slug })"` | `[routerLink]="['/article', a.slug]"` | With hash addresses the link's href is `#/article/x`, as ui-sref wrote it. |
| routing.10 | `ui-sref-active="active"` | `routerLinkActive="active"` with `[routerLinkActiveOptions]="{ exact: true }"` | ui-sref-active follows the state, not the address prefix: without `exact` the Home link (`/`) is active on every page. |
| routing.11 | `$state.go('app.register')` | `router.navigateByUrl('/register')` | |
| routing.12 | Page titles set on `$stateChangeSuccess` from the state's `title`, then by a controller | A `TitleStrategy` that reads `title` and the resolved data of the leaf route | The strategy runs after the components are made: a title set in a constructor is overwritten. |
| routing.13 | `$state.go($state.$current, null, { reload: true })` | `router.navigateByUrl(router.url, { onSameUrlNavigation: 'reload' })` | *Docs only in the flow* (sign-out is not compared). |
