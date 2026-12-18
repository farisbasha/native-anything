---
when: phase=port|fix, mode=app
level: should
check: review
evidence: `bundledNativeModules.json` in the npm package expo@58.1.3 (https://www.npmjs.com/package/expo/v/58.1.3, opened) and the package sources named per row
---
# Community native modules to Expo modules

Versions are the ones Expo SDK 58 pins (`bundledNativeModules.json` of `expo@58.1.3`). Keep each module's call sites:
write the old module's API on the Expo module in one file and import that file where the old module was imported.

| id | bare React Native (coronika, 2020) | Expo SDK 58 | Why |
|---|---|---|---|
| modules.01 | `@react-native-community/async-storage` 1.12 | `@react-native-async-storage/async-storage` 2.2.0 | Same Android file (`databases/RKStorage`, table `catalystLocalStorage`): existing data and one seed serve both. The package moved organisation; the import path changes, the API does not. |
| modules.02 | `react-native-splash-screen` (`SplashScreen.show` in `MainActivity`, `hide()` in JS) | `expo-splash-screen` ~58.0.15: config plugin in `app.json`, `preventAutoHideAsync()` at start, `hideAsync()` where `hide()` was | No `MainActivity` to edit under Continuous Native Generation. |
| modules.03 | `react-native-localize` `findBestAvailableLanguage(tags)` | `expo-localization` ~58.0.5 `getLocales()`, first locale whose tag or language is in the list | Returns `{ languageTag, isRTL }` like the old call, so callers stay. |
| modules.04 | `react-native-push-notification` local notifications | `expo-notifications` ~58.1.11 (`setNotificationChannelAsync`, `scheduleNotificationAsync` with a `DAILY` or `DATE` trigger, `addNotificationResponseReceivedListener`) | The old module asked for `firebase-messaging:+` even for local notifications; Expo needs no Firebase for local ones. |
| modules.05 | `react-native-contacts` `getAll()` | `expo-contacts` ~58.0.12 `getContactsAsync({ fields })`, mapped to `givenName`, `familyName`, `emailAddresses`, `phoneNumbers`, `recordID` | Stored records keep the old shape, so persisted data still reads. The permission text goes in the config plugin. |
| modules.06 | `react-native-fs` (`DocumentDirectoryPath`, `writeFile`, `readDir`, `readFileAssets`) | `expo-file-system/legacy` ~58.0.18 + `expo-asset` for files bundled with the app | Android assets are not files: bundle fonts as Metro assets and read them through `expo-asset`. |
| modules.07 | `react-native-share` `Share.open({ url, type })` | `expo-sharing` ~58.0.24 `shareAsync(uri, { mimeType, dialogTitle })` | |
| modules.08 | `react-native-get-random-values` (for `uuid`) | `expo-crypto` ~58.0.9 `getRandomValues` set on `global.crypto` | Hermes has no `crypto.getRandomValues`. |
| modules.09 | Fonts linked by `react-native.config.js` `assets` | `expo-font` ~58.0.12 config plugin with the same files | The family name stays the file name, so `fontFamily` values stay. |
| modules.10 | `@iconscout/react-native-unicons` 1.0.3 | 2.3.2 | 1.x sets `defaultProps` on function components, which React 19 ignores: icons lose their default size and colour (2.3.2 uses default parameters; both package sources opened). |
| modules.12 | `react-native-modal` (13.0.2, any release up to 14.0.0-rc.1) | a vendored copy with a no-op `InteractionManager` stub, resolved by Metro as `react-native-modal` | React Native 0.88 removed `InteractionManager` (undefined in release builds); the modal throws on open and the app closes (coronika PORT-LOG entry 16). |
| modules.11 | `react-native-keyboard-manager`, `@react-native-community/push-notification-ios`, `react-native-interactable`, `react-native-reanimated` 1, `@react-native-community/masked-view` | none | iOS-only or unused by the screens (no import in `src/`); drop them. |
