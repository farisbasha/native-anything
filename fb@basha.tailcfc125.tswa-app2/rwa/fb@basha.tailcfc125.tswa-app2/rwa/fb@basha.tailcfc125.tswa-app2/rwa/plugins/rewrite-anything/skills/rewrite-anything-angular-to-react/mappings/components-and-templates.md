# Components and templates

Angular 17+ standalone components and the built-in control flow (`@if`, `@for`, `@switch`) to React. Written against the
documentation; not yet run on a measured port.

| Angular | React | Why |
|---|---|---|
| `@Component({ selector, template, imports })` class | A function component; `imports` become ES imports | No registration step; a component is used by importing it. |
| `templateUrl` + `.html` file | The JSX returned by the function | Keep one file per component. |
| `@Input() name` / `input<T>()` | A prop | |
| `@Output() change = new EventEmitter<T>()` / `output<T>()` | A callback prop `onChange: (v: T) => void` | `emit(x)` becomes `onChange(x)`. |
| `model<T>()` / `[(ngModel)]` two-way binding | `value` + `onChange` props | A controlled component. |
| `{{ expr }}` | `{expr}` | Both escape text. |
| `[prop]="expr"` | `prop={expr}` | `[class.active]="x"` becomes a class in `className`; `[style.width.px]="w"` becomes `style={{ width: w }}`. |
| `[ngClass]="{ active: x }"` | `className={x ? 'active' : ''}` or a small join | |
| `(click)="fn($event)"` | `onClick={(e) => fn(e)}` | `$event` is the React synthetic event. |
| `@if (c) { ... } @else { ... }` / `*ngIf` | `c ? ... : ...` | |
| `@for (x of xs; track x.id) { ... } @empty { ... }` | `xs.length ? xs.map((x) => <Item key={x.id} />) : ...` | `track` is `key`. Keep it identical. |
| `@switch` / `ngSwitch` | A `switch` before the return, or a lookup object | |
| `[hidden]="x"` | `hidden={x}` | The sample uses `[hidden]` to keep a node mounted. |
| `<ng-content />` | `{children}` | Named `<ng-content select="...">` slots become props that take JSX. |
| `<ng-template #t>` with `ngTemplateOutlet` | A render prop or a JSX variable | |
| `<ng-container>` | A fragment `<>...</>` | |
| Pipes `{{ x \| date }}`, `\| async`, custom `@Pipe` | A function call in the JSX; `async` becomes state fed by an effect or a query hook | A pure pipe is a pure function. |
| Structural directive written by hand (the sample's `*ifAuthenticated`) | A wrapper component that renders `children` when the store says so | |
| Attribute directive (`@Directive` with `HostListener`) | A hook returning props, or a ref callback | |
| `@ViewChild` / `ElementRef` | `useRef` | |
| `ChangeDetectionStrategy.OnPush` | Nothing to port; React re-renders on state change. Add `memo` only when a profile says so | |
| `DomSanitizer.sanitize(...)` plus `[innerHTML]` | A sanitiser (DOMPurify) plus `dangerouslySetInnerHTML` | Keep a sanitiser; the sample runs `marked` output through Angular's. |
| `<router-outlet />` | `<Outlet />` | See `routing-and-forms.md`. |
