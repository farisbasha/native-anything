---
when: phase=port|prove|fix, mode=web
level: must
check: review
evidence: proof/PORT-LOG.md
---
# What the check sees in a Vue 3 port

Traps between a Vue 3 port and the capture, found while proving the first application. Each one changed a result.

| id | Situation | Do | Why |
|---|---|---|---|
| check.01 | a click handled by a child's Vue listener (a router link) that must also reach a parent's `@click` (a menu that closes), captured under the default frozen clock | put `"clock": "running"` in the flow, and say so in the pre-registration | Vue 3 drops the parent's handler when `Date.now()` has not moved since the handler was attached (`e._vts <= invoker.attached`). The frozen clock makes that always true; Vue 2 compares the event's real `timeStamp` and is not affected. A person never sees it. |
| check.02 | a link's `aria-current="page"` | compare where the original sets it, including addresses with a query | The structure check reads `aria-current`, not the class list: a link that is current in one version and not the other fails the state (router.11). |
| check.03 | `<transition>` classes, `.x-enter` against `.x-enter-from` | review by reading the CSS | Captures switch CSS transitions off: a port that misses the rename passes every state. |
