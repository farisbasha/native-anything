---
when: mode=web
level: should
check: review
---
# Web mode

A unit is a web state, captured from a fresh page load in headless Chrome. `rwa next` says which step you are in;
the kernel (K1 to K10) and the gates decide. When a difference is real and the port cannot remove it, run
`rwa waiver propose` (K4) or `rwa block` (K9).

## Discover and plan
- web.discover.01 List routes from the router (guards, params, hash history), not from links on the home page.
- web.discover.02 Find one data source both builds can use (a mock or seeded API) and quote where it is set.
- web.discover.03 Record the build command and its output folder; capture a build, not a dev server.
- web.plan.01 One unit per route and state, `kind: web-state`, `"proof": {"states": ["<state>"]}`.

## Scaffold
- web.scaffold.01 Copy the global CSS and `public/` unchanged and use the same bundler.
- web.scaffold.02 Build the original and the port against the same mock API or seeded storage.
- web.scaffold.03 Capture the original twice and pass both with `--noise`.

## Port, prove, fix
- web.prove.01 Capture both sides in the same run, on the same machine, with the same Chrome.
- web.prove.03 The pixel budget comes from `--noise`; `--tolerant` misses a one-word change.
- web.fix.01 A few pixels off inside a line of text is usually text split into different nodes.
- web.fix.02 Keep each control's role and accessible name; a link stays a link.

## Sign-off
- web.signoff.01 In COVERAGE.md, name scrolling, hover, focus and behaviour after the first paint.
