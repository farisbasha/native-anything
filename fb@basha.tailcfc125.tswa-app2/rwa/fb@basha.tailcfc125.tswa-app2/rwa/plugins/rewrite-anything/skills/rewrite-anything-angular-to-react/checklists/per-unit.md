# Per unit (route or component)

- Every route has a React route with the same path and the same guard behaviour
- Each service has a hook or store with the same inputs and outputs
- Each `@if`, `@for` and `@switch` branch has its JSX branch; `track` expressions became `key`
- Each `@Output` is a callback prop; each `ng-content` slot is `children` or a prop
- Subscriptions are cleaned up in effect cleanups
- Component styles live in CSS modules applied to the same elements
- Every control has the accessible name it has in the original
- The state captured on both sides and `rwa web compare` printed PASS (structure), then `--pixel` was tried
