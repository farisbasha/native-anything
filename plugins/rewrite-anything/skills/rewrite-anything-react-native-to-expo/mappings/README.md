# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [navigation.md](navigation.md) | React Navigation 4 and 5 to 7: what changed in `navigate`, nested names, navigator props | [@react-navigation/routers 7.6.6](https://www.npmjs.com/package/@react-navigation/routers/v/7.6.6) and [@react-navigation/core 7.25.2](https://www.npmjs.com/package/@react-navigation/core/v/7.25.2) sources, [the coronika port](../../../examples/coronika-expo/src/index.jsx), probe run 50265396113 |
| [system-bars.md](system-bars.md) | a window between the bars (targetSdk below 35) to Expo's edge-to-edge window | [DisplayMetricsHolder.java (0.63.4)](https://github.com/facebook/react-native/blob/v0.63.4/ReactAndroid/src/main/java/com/facebook/react/uimanager/DisplayMetricsHolder.java), [DeviceInfoModule.kt (0.88.2)](https://github.com/facebook/react-native/blob/v0.88.2/packages/react-native/ReactAndroid/src/main/java/com/facebook/react/modules/deviceinfo/DeviceInfoModule.kt), [themes_material.xml (android14-release)](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android14-release/core/res/res/values/themes_material.xml), [the coronika port](../../../examples/coronika-expo/src/utils/SystemBarsView.jsx) |
| [text.md](text.md) | the text-engine difference between React Native 0.63 and 0.88 (known, not fixable in the app) | [CustomStyleSpan.java (0.63.4)](https://github.com/facebook/react-native/blob/v0.63.4/ReactAndroid/src/main/java/com/facebook/react/views/text/CustomStyleSpan.java), [CustomStyleSpan.kt (0.88.2)](https://github.com/facebook/react-native/blob/v0.88.2/packages/react-native/ReactAndroid/src/main/java/com/facebook/react/views/text/internal/span/CustomStyleSpan.kt), coronika runs 50291776033 / 50291788772 |
| [native-modules.md](native-modules.md) | community native modules of a 2020 app to Expo SDK 58 modules | `bundledNativeModules.json` in [expo@58.1.3](https://www.npmjs.com/package/expo/v/58.1.3), the module packages named per row |

The build rules of the original are in [checklists/pre-port.md](../checklists/pre-port.md).
