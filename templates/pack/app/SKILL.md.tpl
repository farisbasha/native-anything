---
name: rewrite-anything-{{id}}
description: Port {{fromWithArticle}} app to {{toTitle}} one screen at a time and check each screen against the original with rwa. Use when asked to rewrite, migrate or port {{fromWithArticle}} app (or some of its screens) to {{toTitle}}.
---

# {{title}}

TODO(pack): one paragraph in the imperative. Say what you port, what checks it, and when a screen
is done. Copy the shape of `packs/expo-to-swiftui/SKILL.md`.

## Guardrails

- Do not change the original app. It is the reference.
- A screen is done only when `rwa parity <screen>` prints PASS. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- TODO(pack): add the guardrails that are specific to {{fromTitle}} and {{toTitle}}.

## Method

1. **Inventory.** TODO(pack): how to list screens, routes and native modules of {{fromWithArticle}} app.
2. **Build the original once.** TODO(pack): the exact commands, and the traps you hit.
3. **Scaffold the {{toTitle}} app.** TODO(pack): what to create, and which `snippets/` to copy.
4. **Port one screen.** TODO(pack): read the original screen and everything it renders, then use `mappings/`.
5. **Parity loop.** Run `rwa parity <screen>`, fix one cause per iteration, rerun.
6. **Report.** Run `rwa report` and `rwa report convert` to keep the proof with the port.
