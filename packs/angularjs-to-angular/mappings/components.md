---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/components/article-helpers/article-list.component.js
---
# Components, directives, filters and templates

AngularJS 1.x `.component()`, `.directive()`, controllers and filters to Angular standalone components, directives and pipes.
Written from the pinned sample, the Angular 22.3 sources and angular.dev. A row marked *docs only* is not used by the sample.

| id | AngularJS | Angular | Why |
|---|---|---|---|
| components.01 | `.component('articleList', { bindings, controller, templateUrl })` | A standalone `@Component({ selector: 'article-list', templateUrl })` | Keep the kebab-case tag as the selector: both frameworks leave the host element in the DOM, so the tree stays the same. |
| components.02 | A controller of a state (`controller: 'HomeCtrl', controllerAs: '$ctrl'`) | The routed component; the template's `$ctrl.x` becomes `x` (or `x()` for a signal) | The state's view and its controller become one class. |
| components.03 | `bindings: { article: '<' }` | `article = input<Article>()` | *Docs only.* |
| components.04 | `bindings: { article: '=' }` and the child mutates the object | `article = model.required<Article>()`; the child sets a new object and every parent binds `[(article)]` up to the owner, which holds a signal (`linkedSignal` over a resolved input) | Every view of the object saw the change after the digest. Angular 22 components are OnPush by default, so a mutated object redraws nothing, and `markForCheck` redraws only the marked branch, not a sibling that shows the same object (the article page's two `<article-actions>`). |
| components.05 | `bindings: { deleteCb: '&' }`, called `$ctrl.deleteCb()` | `deleteCb = output<void>()`, `(deleteCb)="..."` in the parent | The parent's expression (`deleteComment(cmt.id, $index)`) moves into the listener. |
| components.06 | A constructor that reads a binding (`this.article.author`) | Read it in `ngOnInit` or in a `computed` | An input is not set in the constructor: reading `input.required` there throws (RuntimeError 950 in `@angular/core`). AngularJS 1.5 pre-assigned bindings, 1.6+ did not. |
| components.07 | `transclude: true` + `<ng-transclude>` | `<ng-transclude><ng-content></ng-content></ng-transclude>` with `CUSTOM_ELEMENTS_SCHEMA` | `<ng-content>` leaves no element; the original's `<ng-transclude>` element is an inline box around the content. |
| components.08 | Transcluded text at the top level (`<favorite-btn>{{n}}</favorite-btn>`) | Write the `<span class="ng-scope">` around that text in the parent's template | AngularJS 1.5 wraps each top-level text node with non-blank text in a span when it compiles transcluded content. |
| components.09 | An attribute directive with a `link` that sets `element.css(...)` (`show-authed`) | A `@Directive({ selector: '[show-authed]', host: { '[style.display]': ... } })` reading the attribute with `inject(new HostAttributeToken('show-authed'))` | Port what `link` does to the element, here an inline `display: inherit` or `none`. |
| components.10 | `$scope.$watch('User.current', fn)` that copies a value | Read the signal in the template, or `computed` | A watch that only copies is a derived value. |
| components.11 | `$scope.$emit('setPageTo', n)` up, `$scope.$broadcast('setListTo', c)` down | An `output()` up; a new input value down, handled in an `effect` | Name the receiver before porting: the event names do not survive. |
| components.12 | Filters `date:'longDate'`, `date:'yyyy'`, `lowercase` | `DatePipe` with the same format string, `LowerCasePipe` | `longDate` is `MMMM d, y` in both. |
| components.13 | A custom filter `.filter('x', ...)` | A standalone `@Pipe({ name: 'x' })`, pure | *Docs only.* A filter that reads mutable state needs `pure: false`. |
| components.14 | A service or factory (`.service('User', User)`, `.factory`) | `@Injectable({ providedIn: 'root' })`, `inject()` | One instance for the app, as the injector of the module had. |
| components.15 | `ng-repeat="x in xs"` | `@for (x of xs; track $index) {<li>...</li>}` with the element right after the brace | ng-repeat puts no whitespace between the copies; whitespace inside the block would add a gap between inline items. |
| components.16 | `ng-repeat="(k, v) in obj"` | `@for` over `Object.entries(obj)`, or `keyvalue: null` | The `keyvalue` pipe sorts the keys by default; AngularJS kept the object's order. |
| components.17 | `ng-show` / `ng-hide` | `[class.ng-hide]="..."` | The node stays in the DOM (see check.03). |
| components.18 | `ng-if` | `@if` | *Docs only.* The node is removed, as with ng-if. |
| components.19 | `ng-bind="x"` on an element with whitespace inside | `<a>{{ x }}</a>` with nothing else inside | ng-bind replaces the element's content, the whitespace included. |
| components.20 | `ng-class="{ a: x }"` next to `class="..."` | `[class.a]="x"` next to the same `class` | |
| components.21 | `ng-src="{{url}}"` | `[attr.src]="url"` | ng-src sets no attribute while the value is empty; `[src]` with `undefined` writes `src=""` (`ɵɵsanitizeUrl` turns null into an empty string), `[attr.src]` removes the attribute. What an empty `src` draws was not compared: every image of the flow has a value. |
| components.22 | `ng-bind-html="$sce.trustAsHtml(html)"` | `[innerHTML]="html"` | Angular's sanitizer runs on it; for HTML that is escaped already (marked with `sanitize`) it changes nothing. |
