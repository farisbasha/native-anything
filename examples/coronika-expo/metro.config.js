// Expo's Metro config with the original's two additions (metro.config.js of the original): SVG files are components
// (react-native-svg-transformer) and Node core modules resolve to node-libs-react-native (csv-stringify needs `stream`).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.transformer.babelTransformerPath = require.resolve('react-native-svg-transformer/expo');
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== 'svg');
config.resolver.sourceExts = [...config.resolver.sourceExts, 'svg'];
config.resolver.extraNodeModules = require('node-libs-react-native');
module.exports = config;
