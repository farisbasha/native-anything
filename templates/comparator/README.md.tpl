# {{title}} comparator

TODO(comparator): what it compares, what it cannot see.

Files: `compare.ts` (the comparator), `kit.ts` (recorded inputs, planted defects, benign probes).

Checklist before opening a pull request (docs/contributing/comparator.md):

1. Replace every `TODO(comparator)`.
2. Add one line to `src/modes/app/comparators/registry.ts`.
3. `npm test` (runs `test/comparator-{{id}}.test.ts` and the conformance test for every registered comparator).
4. `node dist/src/cli.js conformance {{id}} --out docs/trust` and commit `docs/trust/comparator-{{id}}.json` and `.md`.
5. Add `changes/{{id}}-comparator.md` and label the pull request `judge-change`.
