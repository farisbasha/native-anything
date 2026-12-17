---
when: phase=discover
evidence: TODO a path in this repository (examples/... or packs/...)
---
# TODO Framework: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

## run.01 TODO Take the run command from where the project keeps it
- level: must
- check: G2

TODO: the manifest key, script or Dockerfile line that starts the original. Quote it.
Do: TODO a `"run"` object with `evidence` quoting a real file.
Don't: TODO the tempting wrong source (a dev server that reloads, a guessed command).

## routes.01 TODO List every route with its full path
- level: must
- check: G1

TODO: where routes are declared, how prefixes combine, how parameters are written (convert them to `{name}`).
Do: TODO one route as it appears in a file, and the `METHOD /full/{param}` it becomes.
Don't: TODO list a path without its prefix.

## auth.01 TODO Find how a caller signs in
- level: must
- check: G1

TODO: the middleware, decorator or config that checks the credential; the login route.
Do: TODO quote the line that verifies the credential.
Don't: mark a route `auth: true` by its name.

## seed.01 TODO Find the reset and seed the project already uses
- level: must
- check: G2

TODO: migrations, seed scripts, fixtures. None found: a blocking unknown.
Do: TODO quote the seed command.
Don't: invent a reset command.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
