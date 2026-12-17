---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/angular-to-react/proof/README.md
---
# Before the port

- pre-port.01 The Angular app builds; note the Angular, router and state-library versions
- pre-port.02 You read every routes file, including `loadChildren`, and listed routes, params and guards
- pre-port.03 You wrote a flow file with one state per route and the states that need input
- pre-port.04 The API host is reachable from the build or substituted for a mock, with the one changed line recorded
- pre-port.05 Global styles and `assets/` are copied unchanged into the React project
- pre-port.06 A phone and a desktop viewport are chosen; the original is captured twice for the noise floor
- pre-port.07 Server rendering (`@angular/ssr`) goes under `out_of_scope`: capture the client build.
