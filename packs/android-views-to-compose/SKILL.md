---
name: rewrite-anything-android-views-to-compose
description: Port a classic Android application (XML layouts, Activities and Fragments, Java or Kotlin, Support Library or AndroidX views) to Jetpack Compose one screen at a time, and check each screen against the original on an Android emulator with `rwa prove`. Use when asked to rewrite, migrate or modernise an Android Views application, or some of its screens, to Compose. Experimental, one application measured.
---

# Android Views to Jetpack Compose, one checked screen at a time

You port screens. The `rwa` CLI (rewrite-anything) checks them. A screen is done only when `rwa prove <screen>` prints **PASS**. Never
mark a screen done on your own judgement, and never edit thresholds, masks or flats to make a screen pass.

**Status: experimental, one application measured.** Minimal-Todo (Java, Support Library 23, targetSdk 23) was ported; its pre-registered
screens and the numbers of every run are in `examples/minimal-todo-compose/PREREG.md` and `PORT-LOG.md`, the current result in
`proof/README.md`. Not in the ledger yet.

Requirements: Node 20+, `adb`, an Android emulator or device. Build the original and the port on a build host or a hosted runner
(`.github/workflows/android-proof.yml`), not on a small laptop. Run `npx rewrite-anything doctor --platform android` first.

## Guardrails

- **Do not change how the original looks or behaves.** It is the reference. Allowed build-time edits, each listed in `PREREG.md` and
  `MAPPING.md`, in a scratch copy: a route hook activity, a debuggable debug-signed Release build, replacing dependencies that are no
  longer published with their pinned source, the JDK the old Gradle needs.
- **Keep a mapping file** (`MAPPING.md` next to the Compose app): every layout, Activity and Fragment to its Kotlin file, every rule used.
- **Same data on both sides**: keep the original's storage format (file names, JSON keys, preference names) and seed both apps from one fixture.
- **Port the bugs that show.** A theme applied too late, a field that keeps focus, a dark form in light mode: the user sees them, so the port shows them.
- **Honest results.** If a screen cannot reach the line, leave it failing and write down why. Never add letter spacing, scale or a mask to
  hide a difference whose cause you have not found: look for the cause (`mappings/text.md`, how the size rule was found).

## Method

1. **Inventory.** List every Activity (manifest), the Fragments each one shows, the layouts they inflate, the menus and dialogs, and the
   libraries that draw views (date pickers, spinners, text drawables). Note `targetSdk`, the theme of each Activity and where code calls
   `setTheme`.
2. **Build the original once** from a pinned commit (`examples/minimal-todo-compose/original/build-original.sh` is a template: JDK 8,
   unpublished artifacts from source, the route hook patch). Capture every screen twice to see its noise floor.
3. **Scaffold the Compose app**: one Activity, a route per original screen, the original's storage, its drawables and the Support
   Library's (Apache-2.0) copied into `res/`, `snippets/ViewText.kt` for text.
4. **Port one screen**: read its XML and styles (resolve dimensions for the device's qualifiers), port weights as arithmetic on the window
   height (`mappings/layout.md`), draw text with `ViewText` (`mappings/text.md`), widgets with the original's drawables
   (`mappings/widgets.md`), navigation and data per `mappings/screens-and-state.md`.
5. **Check loop.** `rwa prove <screen>`; when it fails on position, `node snippets/align.mjs <run-dir> name=x,y,w,h ...` gives the offset
   per block. Fix one cause per iteration and log it.
6. **Planted defects and report.** Build each pre-registered defect (`RWA_DEFECT=<id>`) and prove its screen (`android-proof.yml`,
   `defects: true`); then `rwa report`, `rwa report convert`, `rwa shutdown`.

## Rules in this pack

Ids are short; the full id is `android-views-to-compose/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/layout.md](mappings/layout.md) | port, fix | layout | `layout.*` (15) |
| [mappings/screens-and-state.md](mappings/screens-and-state.md) | plan, scaffold, port | navigation, state, storage | `screens.*` (7) |
| [mappings/text.md](mappings/text.md) | port, fix | text | `text.*` (14) |
| [mappings/widgets.md](mappings/widgets.md) | port, fix | widgets, lists, forms, dialogs | `widgets.*` (18) |
