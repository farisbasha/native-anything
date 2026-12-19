---
when: phase=prove|fix, mode=web
level: should
check: review
evidence: proof/README.md
---
# What the check sees

Differences between the two routers that the web and API checks read, from the hosted runs of the first application.

| id | Difference | What the port must do | How it shows |
|---|---|---|---|
| check.01 | After a client navigation the Pages Router writes the page title into `<p id="__next-route-announcer__" aria-live="assertive">` (visually hidden, in the light DOM); the App Router's announcer is a `<next-route-announcer>` element whose live region sits in a shadow root. | Nothing in the port: both announce the title to a screen reader. Since #694 the web element tree reads open shadow roots, so both announcers are compared and the state passes (ledger run 50403722492); before that it failed and was left open. | The structure check reports "accessibility label ... (visually hidden in the original) is not in the port" on a state reached by `router.push` (`dashboard-redirect`, hosted run 50215519307, phone; on the desktop the same item is missing but within the structure tolerances). |
| check.02 | The settled page hides whether content was rendered on the server. | `pageChecks.withoutJavaScript` for the states the server renders with content (`landing` here). | Planted defect W1 (landing rendered only after mount) is decided by that check. |
| check.03 | A page in the account shell renders a spinner on the server until the session is known, in both routers. | Nothing; do not list such states under `withoutJavaScript`. | Read from `components/shared/shell/AppShell.tsx`; both sides' server HTML is the spinner. |
