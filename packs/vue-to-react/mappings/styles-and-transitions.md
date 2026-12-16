---
when: phase=scaffold|port|fix, mode=web
level: should
check: review
evidence: packs/vue-to-react/examples/conduit/react-conduit/src/pages/Article.module.css
---
# Styles and transitions

Measured on Vue 3.5 and React 19.1 with Vite, same headless Chrome on both sides.

| id | Vue | React | Why |
|---|---|---|---|
| styles.01 | Global stylesheet linked from `index.html` (`/main.css`) | The same file, the same link | Copy it byte for byte first. The Conduit port reproduces the original pixel for pixel with the original CSS, so the CSS is not where a difference comes from. |
| styles.02 | `<style scoped>` | CSS modules: `Foo.module.css`, `import styles from './Foo.module.css'`, `className={styles.row}` | Both limit a rule to one component. Vue adds a `data-v-xxxx` attribute and the rule only hits elements in that SFC's own template, not child components' roots. A CSS module hashes the class name. Convert kebab-case class names to camelCase (`.align-left` to `styles.alignLeft`). |
| styles.03 | Scoped rule on an element that also has global classes | Keep both: `className={`row ${styles.row}`}` | The sample's `Article.vue` adds `margin-right: 0` to `.row`. |
| styles.04 | `:deep(.child)` | `:global(.child)` inside the module, or a prop that passes a class down | Reach into child elements deliberately. |
| styles.05 | `:slotted(...)`, `:global(...)` | `:global(...)` in a module | |
| styles.06 | `v-bind(color)` in CSS | A CSS variable set by `style={{ '--color': color }}` and `color: var(--color)` | Vue does exactly this under the hood. |
| styles.07 | `<style module>` and `$style.x` | The same CSS module with `styles.x` | |
| styles.08 | `<style lang="scss">` | Keep the preprocessor (`sass` in Vite) | Vite handles it for both. |
| styles.09 | Utility framework (Tailwind) | The same classes; keep the config | Class strings copy over unchanged. |
| styles.10 | `<Transition name="fade">` and `.fade-enter-active` classes | `react-transition-group` `CSSTransition`, or CSS animations driven by a state class, or the View Transition API | The class names Vue adds (`-enter-from`, `-enter-active`, `-enter-to`) are the contract. The web driver switches animations off for the check, so measure motion another way. |
| styles.11 | `<TransitionGroup>` | `TransitionGroup` from `react-transition-group`, or Motion | Keys must be stable in both. |
| styles.12 | Inline `style` with kebab-case (`margin-right`) | camelCase object (`marginRight`) | |
| styles.13 | `class` on a component root (fallthrough) | An explicit `className` prop | See [components-and-templates.md](components-and-templates.md). |
| styles.14 | Static assets in `public/` | Same folder, same absolute URLs | Vite serves `public/` the same way. |
