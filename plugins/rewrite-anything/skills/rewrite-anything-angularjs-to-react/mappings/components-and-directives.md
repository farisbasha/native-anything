---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angularjs-realworld-example-app/blob/08755ca543e13cb26bc7086d0596ad58567a6f78/src/js/components/article-helpers/article-list.component.js
---
# Components, directives, filters and scope

AngularJS 1.x `.component()`, `.directive()`, controllers and filters to React function components and hooks. Written from the
AngularJS developer guide and the pinned RealWorld sample before its port. A row marked *docs only* is not used by the sample.

| id | AngularJS | React | Why |
|---|---|---|---|
| components.01 | `.component('articleList', { bindings, controller, templateUrl })` | A function component `ArticleList` | The tag name is the camelCase name in kebab case: `<article-list>` is a host element in the DOM (see check rules). |
| components.02 | `bindings: { article: '<' }` (one-way) | A prop | *Docs only.* Changing a property of the object still reaches the parent. |
| components.03 | `bindings: { article: '=' }` (two-way) and the child mutates it (`this.article.favoritesCount++`) | The parent owns the state and passes a setter, or the child keeps a local copy | A child mutation in AngularJS is seen by the parent and every sibling bound to the same object; a React prop is a snapshot. Find who else reads the object before choosing. |
| components.04 | `bindings: { onDelete: '&' }`, called as `this.onDelete()` or `deleteCb()` | A callback prop | |
| components.05 | Controller constructor reading `this.binding` | Read the prop during render | Works in 1.5 only (bindings pre-assigned); from 1.6 the binding is `undefined` until `$onInit`. Check the AngularJS version before trusting what the original does. |
| components.06 | `$onInit`, `$onChanges`, `$onDestroy` | `useEffect(..., [])`, `useEffect` on the props, the effect's cleanup | *Docs only.* Bindings are ready in `$onInit`, not before. |
| components.07 | `transclude: true` + `<ng-transclude>` | `children` | The `<ng-transclude>` element stays in the DOM around the children. |
| components.08 | `.directive('showAuthed', ...)` with `restrict: 'A'` and a `link` function that sets `element.css(...)` | Compute the style or the condition in the component that owns the element | An attribute directive has no React equivalent; port what its `link` does to the element. |
| components.09 | `$scope.$watch('x', fn)` | Derive during render, or `useEffect` on `x` | A watch that only copies a value into the controller is a derived value. |
| components.10 | `$scope.$emit` / `$broadcast` / `$on` between components | A callback prop, or state lifted to the common parent | Events climb (`$emit`) or fall (`$broadcast`) the scope tree; name the receiver before porting. |
| components.11 | `{{ x \| date:'longDate' }}`, `\| lowercase` | `toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })`, `toLowerCase()` | Built-in filters are functions. |
| components.12 | `ng-repeat="x in xs"`, `ng-repeat="(k, v) in obj"` | `xs.map`, `Object.entries(obj).map` | AngularJS keeps the object's key order as `for...in` does; so does `Object.entries`. |
| components.13 | `ng-show` / `ng-hide` | Keep the node and toggle the `ng-hide` class (or `display: none !important`) | The node stays in the DOM. No check sees the difference while it is hidden (seeded defect `hidden-node-removed`), but the next state that shows it does: keep it. |
| components.14 | `ng-if` | `cond && <X />` | *Docs only.* Unlike `ng-show`, the node is removed. |
| components.15 | `ng-bind="x"` and `{{x}}`, `::` one-time bindings | `{x}` | One-time bindings do not update after the first stable value: keep that if the original relies on it. |
| components.16 | `ng-class="{ active: a, disabled: b }"` on an element with a static `class` | Build the class string: static classes first, then the true keys | |
| components.17 | `ng-src="{{url}}"` | `src={url}` | |
