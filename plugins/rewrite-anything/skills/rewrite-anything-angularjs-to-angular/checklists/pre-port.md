---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/angularjs-to-angular/proof/PREREG.md
---
# Before the port

- pre-port.01 Find the AngularJS version that is installed (`angular/package.json` or the banner of `angular.js`), not the range: 1.5 and 1.6+ differ in bindings and in the hash prefix (`#/` and `#!/`).
- pre-port.02 The original builds with its own tools (gulp, grunt, bower); if they need an old node, run only the build on it and record the version and its checksum.
- pre-port.03 You listed every state or route (`$stateProvider`, `$routeProvider`), its params, `resolve`, redirects and `otherwise`.
- pre-port.04 You listed what reacts to keys, `change` or blur (`ng-keyup`, `ng-change`, `ng-blur`, watches) and wrote a flow state for each.
- pre-port.05 The flow has an unknown address of several segments, not only one (routing.07, routing.08).
- pre-port.06 The Angular app builds with `preserveWhitespaces: true`, with font and critical-CSS inlining off (`"optimization": { "fonts": false, "styles": { "inlineCritical": false } }`), so `index.html` keeps the original's `<link>` tags.
