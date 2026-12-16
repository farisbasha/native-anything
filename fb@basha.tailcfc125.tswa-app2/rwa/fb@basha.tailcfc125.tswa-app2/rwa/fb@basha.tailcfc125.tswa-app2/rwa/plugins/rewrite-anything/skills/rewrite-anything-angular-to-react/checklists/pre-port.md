# Before the port

- The Angular app builds; note the Angular, router and state-library versions
- You read every routes file, including `loadChildren`, and listed routes, params and guards
- You wrote a flow file with one state per route and the states that need input
- The API host is reachable from the build or substituted for a mock, with the one changed line recorded
- Global styles and `assets/` are copied unchanged into the React project
- A phone and a desktop viewport are chosen; the original is captured twice for the noise floor
