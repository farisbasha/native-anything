---
name: rewrite-anything-ionic-to-expo
description: Port an Ionic (Angular) app to Expo (React Native) one screen at a time and check each screen against the original with rwa. Use when asked to rewrite, migrate or port an Ionic (Angular) app (or some of its screens) to Expo (React Native).
---

# Ionic (Angular) to Expo (React Native)

TODO(pack): one paragraph in the imperative. Say what you port, what checks it, and when a screen
is done. Copy the shape of `packs/expo-to-swiftui/SKILL.md`.

## Guardrails

- Do not change the original app. It is the reference.
- A screen is done only when `rwa prove <screen>` prints PASS. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- TODO(pack): add the guardrails that are specific to Ionic (Angular) and Expo (React Native).

## Method

1. **Inventory.** TODO(pack): how to list screens, routes and native modules of an Ionic (Angular) app.
2. **Build the original once.** TODO(pack): the exact commands, and the traps you hit.
3. **Scaffold the Expo (React Native) app.** TODO(pack): what to create, and which `snippets/` to copy.
4. **Port one screen.** TODO(pack): read the original screen and everything it renders, then use `mappings/`.
5. **Check loop.** Run `rwa prove <screen>`, fix one cause per iteration, rerun.
6. **Report.** Run `rwa report` and `rwa report convert` to keep the proof with the port.

## Rules in this pack

Ids are short; the full id is `ionic-to-expo/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.
TODO(pack): keep this table in step with the files: the counts, and one row for each file you add.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (3) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | all | `routing.*` (1) |
