---
name: rewrite-anything-ionic-to-expo
description: Port an Ionic (Angular) app to Expo (React Native) one screen at a time and check each screen against the original with rwa. Use when asked to rewrite, migrate or port an Ionic (Angular) app (or some of its screens) to Expo (React Native).
---

# Ionic (Angular) to Expo (React Native)

You rebuild a hybrid application (Angular pages and Ionic web components drawn in the Android WebView, native features
through Capacitor plugins) as a native Expo application: React Native views that draw what Ionic's material design mode
draws, the same routes, guards and stored keys. `rwa prove` checks every screen against the original on the same Android
emulator, and `rwa flows run` checks what a user does. A screen is done when `rwa prove <screen>` prints PASS.

## Guardrails

- Do not change the original app. It is the reference.
- A screen is done only when `rwa prove <screen>` prints PASS. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- Build-time edits of the original (route hook, signing) are listed in the pre-registration and change nothing a user sees.
- Keep the original's stored keys (Capacitor Preferences keys become AsyncStorage keys of the same name).
- Never wrap the original's web build in a WebView and call it a port: every page is rebuilt with native views.

## Method

1. **Inventory.** List the routes from `app.routes.ts` and the tab routes, the guards, the overlays the pages open (modal, popover, menu), and the Capacitor plugins from `package.json`.
2. **Build the original once** with its own native-build commands and a declared route hook: `checklists/pre-port.md`. Capture it against itself before you register.
3. **Scaffold the Expo app** with Continuous Native Generation (`app.json`, no committed `android/`), a debuggable Release build and the same stored keys.
4. **Port one screen.** Read the page's template, styles and component class, and the Ionic components it uses at their locked version, then use `mappings/`.
5. **Check loop.** Run `rwa prove <screen>`, fix one cause per iteration, rerun.
6. **Report.** Run `rwa report` and `rwa report convert` to keep the proof with the port.

## Rules in this pack

Ids are short; the full id is `ionic-to-expo/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (9) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | all | `routing.*` (1) |
