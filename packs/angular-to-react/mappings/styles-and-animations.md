---
when: phase=scaffold|port|fix, mode=web
level: should
check: review
evidence: https://github.com/gothinkster/angular-realworld-example-app/blob/a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c/src/app/features/article/components/article-list.component.ts
---
# Styles and animations

Checked on the Conduit port ([proof](../proof/README.md)): the sample has no component styles worth porting except one `cursor: pointer`; the shared
stylesheet and the SVG assets were copied byte for byte (styles.01) and the pixels match.

| id | Angular | React | Why |
|---|---|---|---|
| styles.01 | Global `styles` in `angular.json` | The same stylesheet imported once (or linked from `index.html`) | Copy it byte for byte first. The sample takes its theme from a shared stylesheet. |
| styles.02 | Component `styles` / `styleUrls` (emulated encapsulation: `_ngcontent-xxx` attributes) | CSS modules next to the component | Both scope a rule to one component. Class names become `styles.name`. |
| styles.03 | `ViewEncapsulation.None` | A global stylesheet | |
| styles.04 | `:host`, `:host-context()` | A root class on the component, or a module class | |
| styles.05 | `::ng-deep` | `:global(...)` inside a module | |
| styles.06 | `[style.x]`, `[class.x]` bindings | `style`, `className` | |
| styles.07 | `@angular/animations` (`trigger`, `state`, `transition`) | CSS transitions driven by a state class, Motion, or `react-transition-group` | The driver switches animations off for capture, so check motion separately. |
| styles.08 | `ngClass` with transitions on enter and leave (`animate.enter` / `animate.leave`) | `react-transition-group` or the View Transition API | |
| styles.09 | Angular Material theming | MUI theme, or CSS variables | Rebuild components with the target kit; match the tokens, not the markup. |
| styles.10 | Static `assets/` | `public/` with the same URLs | |
