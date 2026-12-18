# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [navigation.md](navigation.md) | React Navigation 4 and 5 to 7: what changed in `navigate`, nested names, navigator props | the sources of `@react-navigation/routers` 7.6.6 and `@react-navigation/core` 7.25.2 (npm), the coronika port |
| [native-modules.md](native-modules.md) | community native modules of a 2020 app to Expo SDK 58 modules | `bundledNativeModules.json` in [expo@58.1.3](https://www.npmjs.com/package/expo/v/58.1.3), the module packages named per row |

More mapping files (navigation, layout, system bars) come with the coronika port. The build rules of the original are in
[checklists/pre-port.md](../checklists/pre-port.md).
