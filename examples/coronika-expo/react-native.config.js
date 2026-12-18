// @iconscout/react-native-unicons is JavaScript only (react-native-svg paths) but ships an empty android/ project whose
// build.gradle calls jcenter(), which Gradle 8 no longer has. Keep it out of autolinking, as the original's Gradle 6 build
// could afford not to.
module.exports = {
  dependencies: {
    '@iconscout/react-native-unicons': { platforms: { android: null, ios: null } },
  },
};
