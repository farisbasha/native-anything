# Styles and animations

| Angular | React | Why |
|---|---|---|
| Global `styles` in `angular.json` | The same stylesheet imported once (or linked from `index.html`) | Copy it byte for byte first. The sample takes its theme from a shared stylesheet. |
| Component `styles` / `styleUrls` (emulated encapsulation: `_ngcontent-xxx` attributes) | CSS modules next to the component | Both scope a rule to one component. Class names become `styles.name`. |
| `ViewEncapsulation.None` | A global stylesheet | |
| `:host`, `:host-context()` | A root class on the component, or a module class | |
| `::ng-deep` | `:global(...)` inside a module | |
| `[style.x]`, `[class.x]` bindings | `style`, `className` | |
| `@angular/animations` (`trigger`, `state`, `transition`) | CSS transitions driven by a state class, Motion, or `react-transition-group` | The driver switches animations off for capture, so check motion separately. |
| `ngClass` with transitions on enter and leave (`animate.enter` / `animate.leave`) | `react-transition-group` or the View Transition API | |
| Angular Material theming | MUI theme, or CSS variables | Rebuild components with the target kit; match the tokens, not the markup. |
| Static `assets/` | `public/` with the same URLs | |
