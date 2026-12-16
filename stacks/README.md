# Stack playbooks

One folder per framework. Each holds three short rule files the agent reads at the right moment
([docs/rules/STYLE.md](../docs/rules/STYLE.md) is the format; layer L3 of the harness):

| File | Read in | Says |
|---|---|---|
| `DISCOVER.md` | phase 1, discover | where this framework keeps the run command, the routes (or screens), auth, seed and reset, and how to write each into `.rewrite-anything/discovery.json` (`discovery@0`) with a file and a quote |
| `LEAVING.md` | plan, port, fix, when this framework is the original | what it does implicitly (defaults, error shapes, parsing) that a port must keep |
| `ARRIVING.md` | scaffold, port, fix, when this framework is the target | how to build a port in it that the proof can start, reset and compare |

`rwa detect` is the fast hint; the playbook is how the agent turns it into facts. The files ship in the npm package
(`node_modules/rewrite-anything/stacks/<id>/`), so an agent can read them without a checkout.
Pair-specific rules (Express to Fastify) stay in the pack; a playbook only describes one framework.

The folder name is the detector's framework id, except for family folders: `go` (Gin, Echo, Fiber), `rust` (Axum,
Actix Web), `expo` (Expo and bare React Native), `spring-boot`, `vue` (also read for Nuxt), `jetpack-compose` (also
read for Android Views). The map is `PLAYBOOK_FOR` in `src/core/discover/playbooks.ts`.

## Adding a playbook

1. Copy `templates/stack/` to `stacks/<id>/` and replace every `TODO`.
2. Each file is at most 60 lines (`DISCOVER.md` 62: it starts with the two-line quoting note from the template, keep it); each rule has an id (`run.01`), a `level`, a `check` (a gate or `review`); a `must`
   rule has a gate, a `Do:` and a `Don't:` line. `DISCOVER.md` has `run`, `auth`, `routes` or `screens`, and `seed` or
   `reset` rules, each with a quoted example, from a reference app in this repository where one exists, and ends with
   the `rwa validate` step.
3. Only facts you can point to (the framework's docs, a file in `examples/` or `packs/`). Fewer correct rules beat many.
4. If the folder name differs from the detector's framework id, add one line to `PLAYBOOK_FOR`.
5. Check: `npm run build && node --test dist/test/stacks/playbooks.test.js`.
