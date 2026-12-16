---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts
---
# Components and templates

Angular 17+ standalone components and the built-in control flow (`@if`, `@for`, `@switch`) to React. Written against the
documentation; not yet run on a measured port.

| id | Angular | React | Why |
|---|---|---|---|
| components.01 | `@Component({ selector, template, imports })` class | A function component; `imports` become ES imports | No registration step; a component is used by importing it. |
| components.02 | `templateUrl` + `.html` file | The JSX returned by the function | Keep one file per component. |
| components.03 | `@Input() name` / `input<T>()` | A prop | |
| components.04 | `@Output() change = new EventEmitter<T>()` / `output<T>()` | A callback prop `onChange: (v: T) => void` | `emit(x)` becomes `onChange(x)`. |
| components.05 | `model<T>()` / `[(ngModel)]` two-way binding | `value` + `onChange` props | A controlled component. |
| components.06 | `{{ expr }}` | `{expr}` | Both escape text. |
| components.07 | `[prop]="expr"` | `prop={expr}` | `[class.active]="x"` becomes a class in `className`; `[style.width.px]="w"` becomes `style={{ width: w }}`. |
| components.08 | `[ngClass]="{ active: x }"` | `className={x ? 'active' : ''}` or a small join | |
| components.09 | `(click)="fn($event)"` | `onClick={(e) => fn(e)}` | `$event` is the React synthetic event. |
| components.10 | `@if (c) { ... } @else { ... }` / `*ngIf` | `c ? ... : ...` | |
| components.11 | `@for (x of xs; track x.id) { ... } @empty { ... }` | `xs.length ? xs.map((x) => <Item key={x.id} />) : ...` | `track` is `key`. Keep it identical. |
| components.12 | `@switch` / `ngSwitch` | A `switch` before the return, or a lookup object | |
| components.13 | `[hidden]="x"` | `hidden={x}` | The sample uses `[hidden]` to keep a node mounted. |
| components.14 | `<ng-content />` | `{children}` | Named `<ng-content select="...">` slots become props that take JSX. |
| components.15 | `<ng-template #t>` with `ngTemplateOutlet` | A render prop or a JSX variable | |
| components.16 | `<ng-container>` | A fragment `<>...</>` | |
| components.17 | Pipes `{{ x \| date }}`, `\| async`, custom `@Pipe` | A function call in the JSX; `async` becomes state fed by an effect or a query hook | A pure pipe is a pure function. |
| components.18 | Structural directive written by hand (the sample's `*ifAuthenticated`) | A wrapper component that renders `children` when the store says so | |
| components.19 | Attribute directive (`@Directive` with `HostListener`) | A hook returning props, or a ref callback | |
| components.20 | `@ViewChild` / `ElementRef` | `useRef` | |
| components.21 | `ChangeDetectionStrategy.OnPush` | Nothing to port; React re-renders on state change. Add `memo` only when a profile says so | |
| components.22 | `DomSanitizer.sanitize(...)` plus `[innerHTML]` | A sanitiser (DOMPurify) plus `dangerouslySetInnerHTML` | Keep a sanitiser; the sample runs `marked` output through Angular's. |
| components.23 | `<router-outlet />` | `<Outlet />` | See `routing-and-forms.md`. |
