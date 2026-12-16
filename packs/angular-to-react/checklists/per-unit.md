---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/angular-to-react/proof/README.md
---
# Per unit (route or component)

- per-unit.01 Every route has a React route with the same path and the same guard behaviour
- per-unit.02 Each service has a hook or store with the same inputs and outputs
- per-unit.03 Each `@if`, `@for` and `@switch` branch has its JSX branch; `track` expressions became `key`
- per-unit.04 Each `@Output` is a callback prop; each `ng-content` slot is `children` or a prop
- per-unit.05 Subscriptions are cleaned up in effect cleanups
- per-unit.06 Component styles live in CSS modules applied to the same elements
- per-unit.07 Every control has the accessible name it has in the original
- per-unit.08 The state captured on both sides and `rwa web compare` printed PASS (structure), then `--pixel` was tried
- per-unit.09 Compare the DOM after the first settle; Zone.js and change detection are not part of the page.
- per-unit.10 Keep emulated style encapsulation: a component's rules apply only to its own template, as with CSS modules (`per-unit.06`).
