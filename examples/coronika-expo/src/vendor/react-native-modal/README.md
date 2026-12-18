# react-native-modal 13.0.2, vendored

`dist/` of react-native-modal 13.0.2 (MIT, LICENSE.md, https://github.com/react-native-modal/react-native-modal), copied
unchanged except for `modal.js`: the removed `InteractionManager` import is replaced by a no-op stub (see the comment there).
`metro.config.js` resolves `react-native-modal` to this folder, so the app's imports stay as they were.
