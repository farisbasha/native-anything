---
name: rewrite-anything-angularjs-to-angular
description: Port an AngularJS (1.x) application to Angular one state at a time and check each state against the original with rwa. Use when asked to rewrite, migrate or upgrade an AngularJS application (or some of its screens) to Angular.
---

# AngularJS to Angular

Port an AngularJS 1.x application to current Angular (standalone components, signals, the `Router`, `HttpClient`) state by
state: copy each template and change only its directive syntax, turn controllers into components, services into injectables,
filters into pipes, ui-router or ngRoute states into routes with resolvers and guards. Check every state in the same browser
against the original with `rwa web capture` and `rwa web compare` (structure, pixels, console). A state is done when both
comparators pass it at the default thresholds at both viewports.

## Guardrails

- Do not change the original app. It is the reference; build it with its own tools and pinned dependencies.
- A state is done only when `rwa web compare` passes it with the default thresholds. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- Keep the template's whitespace (`preserveWhitespaces: true`) and the original's hash addresses; both change what a person sees.
- Hold every value a template reads in a signal: without the digest, a field set in a callback is never drawn (`state.01`).
- Keep the original's bugs that show (`check.07`); fix them after the proof, as their own change.

## Method

1. **Inventory.** List every state (`$stateProvider.state`, `$routeProvider.when`) with its url, params, `resolve`, guard and
   `otherwise`; every component, directive, filter and service; what reacts to keys or changes (`checklists/pre-port.md`).
2. **Build the original once.** Use its own build (gulp, grunt) on the node it needs, with a lockfile you commit; replace only
   dead hosts and the API address, and say which lines. Capture it twice at both viewports: the two runs must match.
3. **Scaffold the Angular app.** Angular CLI application builder, standalone components, `provideRouter(routes,
   withHashLocation(), withComponentInputBinding())`, `provideHttpClient(withInterceptors([...]))`, the `.ng-hide` rule in
   `index.html`, `preserveWhitespaces: true`, font and critical-CSS inlining off. The example is
   `examples/conduit/port/`.
4. **Port one state.** Services first (`mappings/http-and-state.md`), then the route (`mappings/routing.md`), then the template
   copied from the original file and its components (`mappings/components.md`, `mappings/forms.md`), then what the DOM must keep
   (`mappings/what-the-check-sees.md`).
5. **Check loop.** Capture the state with the flow, compare, fix one cause per iteration, rerun (`checklists/per-unit.md`).
6. **Report.** `rwa web report` writes the proof report; keep it with the port and list what the flow does not cover
   (`checklists/done-when.md`).

## Rules in this pack

Ids are short; the full id is `angularjs-to-angular/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/components.md](mappings/components.md) | port, fix | components, templates | `components.*` (22) |
| [mappings/routing.md](mappings/routing.md) | port, fix | routing | `routing.*` (13) |
| [mappings/http-and-state.md](mappings/http-and-state.md) | port, fix | data, state | `http.*` (6), `state.*` (3) |
| [mappings/forms.md](mappings/forms.md) | port, fix | forms, events | `forms.*` (10) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | port, prove, fix | proof | `check.*` (8) |
