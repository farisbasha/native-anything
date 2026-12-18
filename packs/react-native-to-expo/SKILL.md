---
name: rewrite-anything-react-native-to-expo
description: Port a bare React Native app to Expo one screen at a time and check each screen against the original with rwa. Use when asked to rewrite, migrate or port a bare React Native app (or some of its screens) to Expo.
---

# bare React Native to Expo

You move an old React Native CLI application (its own `android/` and `ios/` folders, community native modules, an old
React Navigation) to a current Expo application: Expo modules instead of community native modules, config plugins and
Continuous Native Generation instead of hand-edited native folders. The JavaScript screens mostly stay; what changes is
everything around them. `rwa prove` checks every screen against the original on the same Android emulator, and
`rwa flows run` checks what a user does. A screen is done when `rwa prove <screen>` prints PASS.

## Guardrails

- Do not change the original app. It is the reference. Build-time edits (route hook, signing, toolchain pins) are listed in
  the pre-registration and change nothing a user sees.
- A screen is done only when `rwa prove <screen>` prints PASS. Never edit thresholds to make it pass.
- Keep a `MAPPING.md` next to the new app: every original file, the new file, every rule used.
- Never commit an `android/` or `ios/` folder of the port: `expo prebuild` generates it from `app.json` and config plugins.
- Keep the original's storage format (AsyncStorage keys, files), so the same seed and existing users' data serve both.

## Method

1. **Inventory.** List the screens and routes from the navigators (`createStackNavigator`, `createBottomTabNavigator`,
   `react-navigation` 4 `createAppContainer`), and every native module from `package.json`, `android/settings.gradle`
   (hand-linked projects) and `MainApplication.java`.
2. **Build the original once** with the toolchain of its date: `checklists/pre-port.md` (Node, JDK, NDK, a dated lockfile,
   JCenter, dynamic Gradle versions, dead CLI plugins, signing, a route hook). Capture it against itself before you register.
3. **Scaffold the Expo app.** `app.json` with the original's package-level settings as config plugins, `index.js` with
   `registerRootComponent`, `metro.config.js` from `expo/metro-config` plus the original's Metro additions. Build a
   debuggable Release with `snippets/debuggable-release.gradle`.
4. **Port one screen.** Carry the original's JavaScript over, then replace each removed or community API with its Expo
   counterpart behind the same call (the mapping files of this pack).
5. **Check loop.** Run `rwa prove <screen>`, fix one cause per iteration, rerun.
6. **Report.** Run `rwa report` and `rwa report convert` to keep the proof with the port.

## Rules in this pack

Ids are short; the full id is `react-native-to-expo/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (12) |
| [mappings/native-modules.md](mappings/native-modules.md) | port, fix | native modules | `modules.*` (12) |
| [mappings/navigation.md](mappings/navigation.md) | port, fix | navigation | `nav.*` (6) |
| [mappings/system-bars.md](mappings/system-bars.md) | port, fix | layout, system bars | `system-bars.*` (5) |
| [mappings/text.md](mappings/text.md) | port, fix, prove | text | `text.*` (2) |
