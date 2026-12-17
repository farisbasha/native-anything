---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/angularjs-to-react/examples/conduit/PREREG.md
---
# Before the port

- pre-port.01 Find the AngularJS version that is really installed (`angular/package.json`, or the banner of `angular.js`), not the range: 1.5 and 1.6+ differ in bindings and hash prefix.
- pre-port.02 The original builds with its own tools (gulp, grunt, bower); if they need an old node, run only the build on it and record the version and its checksum.
- pre-port.03 You listed every state or route (`$stateProvider`, `$routeProvider`), its params, `resolve` and redirects, and `otherwise`.
- pre-port.04 You listed what reacts to keys, `change` or blur (`ng-keyup`, `ng-change`, `ng-blur`, watches) and wrote a flow state for each.
- pre-port.05 The flow has states for filled forms and for the API's validation errors, reached by typing and submitting.
- pre-port.06 Dead third-party hosts (stylesheets, CDNs) are found by loading the built original, and replaced by a recorded copy.
- pre-port.07 The original is captured twice at a phone and a desktop size, with no console error, before the port starts.
