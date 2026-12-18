# coronika: original file to port file

The port carries the original's JavaScript (`src/`, MIT, `LICENSE-original`) over to Expo SDK 58 and changes it only where
the platform change requires it. Rule ids are those of `packs/react-native-to-expo`.

## Native project

| Original | Port | Rules |
|---|---|---|
| `android/` (Gradle 6.2, AGP 3.5.3, hand-linked `settings.gradle`, `MainActivity.java`, `MainApplication.java`, manifest) | none committed: `expo prebuild` generates it from `app.json` (Continuous Native Generation) | modules.02, modules.09 |
| `android/app/build.gradle` `applicationId de.kreativzirkel.coronika`, `versionCode 72`, `versionName 2.1.1` | `app.json` `android.package dev.rewriteanything.coronika_expo` (a different package, so both install side by side), `versionCode 72`, `version 2.1.1` | |
| manifest permissions (contacts, vibrate, boot, wake lock, C2DM, external storage) | `android.permissions` plus the permissions the Expo modules add | modules.04, modules.05 |
| manifest `screenOrientation="portrait"`, `windowSoftInputMode="adjustPan"` | `orientation: portrait`, `softwareKeyboardLayoutMode: pan` | |
| `react-native.config.js` `assets: ['./src/assets/fonts/']` | `expo-font` plugin with the same files | modules.09 |
| `res/values/styles.xml` `AppTheme` (Theme.AppCompat.Light.NoActionBar, black navigation bar) | `src/utils/SystemBarsView.jsx` (status-bar inset, black navigation-bar inset), `index.js` (`NavigationBar.setStyle('dark')`) | |
| `react-native-splash-screen` (`SplashScreen.show` in `MainActivity`) | `expo-splash-screen` plugin; `preventAutoHideAsync()` in `index.js` | modules.02 |
| `metro.config.js` (SVG transformer, `node-libs-react-native`) | `metro.config.js` on `expo/metro-config` with the same two additions | |
| `babel.config.js` (`metro-react-native-babel-preset`, two proposal plugins) | none: Expo applies `babel-preset-expo` when the project has no Babel config (optional chaining and object spread are in it) | |
| `index.js` `AppRegistry.registerComponent`, `react-native-get-random-values` | `registerRootComponent`, `src/polyfills.js` (`expo-crypto`) | modules.08 |

## JavaScript

| Original | Port | Rules |
|---|---|---|
| `src/createStore.js`: `@react-native-community/async-storage`, `redux/src/*` deep imports, `redux-thunk` default export | `@react-native-async-storage/async-storage`, `legacy_createStore` from `redux` 5, `{ thunk }` | modules.01 |
| `src/index.jsx`: `enableScreens()`, `react-native-keyboard-manager` (iOS), `RNLocalize`, `SafeAreaView`, stack `headerMode`/`mode`, `Appearance.removeChangeListener`, `Dimensions.removeEventListener` | screens on by default, removed, `src/localize.js`, root `SystemBarsView`, `screenOptions.headerShown` / `presentation`, subscriptions `.remove()` | modules.03, modules.11 |
| `src/i18n.jsx` `react-native-localize` | `src/localize.js` on `expo-localization` | modules.03 |
| `navigation.navigate(name)` (React Navigation 5: goes back to the route when it is in the stack) | `navigation.navigateDeprecated(name)` and `navigationInChildEnabled` on the container (React Navigation 7) | |
| `Splash.jsx` `react-native-splash-screen` `hide()` | `expo-splash-screen` `hideAsync()` | modules.02 |
| `Settings/logic.js` `react-native-push-notification`, `push-notification-ios` | `src/notifications.js` (the same calls on `expo-notifications`) | modules.04 |
| `Directory/importPersons.js` `react-native-contacts` | `expo-contacts`, records mapped to the old shape | modules.05 |
| `Export/logic.js`, `Export/createPdfFile.js` `react-native-fs`, `react-native-share`, `WRITE_EXTERNAL_STORAGE` + Downloads | `src/fs.js` (`expo-file-system/legacy`, `expo-asset`, `expo-sharing`, Storage Access Framework) | modules.06, modules.07 |
| `widgets/Layout.jsx` `SafeAreaView`, `StatusBar backgroundColor` | `View`, `StatusBar` without background (edge-to-edge) | |
| `@iconscout/react-native-unicons` 1.0.3 | 2.3.2 | modules.10 |

## Proof-only additions

| File | What |
|---|---|
| `src/rwaRoute.js`, four lines in `Splash.jsx` | the same route hook as the original's build-time patch, on `coronikaexpo://` |
| `src/rwaDefect.js`, `src/rwaDefectId.js` | planted-defect switch (`RWA_DEFECT=<id> ./build.sh`), empty in the faithful build |
| `build.sh` | fetches the three Noto fonts from the original's pinned commit (12.6 MB, PDF export only), builds a debuggable Release APK |
