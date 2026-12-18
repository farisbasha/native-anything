// Expo's Metro config with the original's two additions (metro.config.js of the original): SVG files are components
// (react-native-svg-transformer) and Node core modules resolve to node-libs-react-native (csv-stringify needs `stream`).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.transformer.babelTransformerPath = require.resolve('react-native-svg-transformer/expo');
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== 'svg');
config.resolver.sourceExts = [...config.resolver.sourceExts, 'svg'];
config.resolver.extraNodeModules = require('node-libs-react-native');
// react-native-modal resolves to the vendored copy without InteractionManager (src/vendor/react-native-modal/README.md)
const path = require('node:path');
const vendoredModal = path.join(__dirname, 'src/vendor/react-native-modal/index.js');
const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'react-native-modal'
    ? { type: 'sourceFile', filePath: vendoredModal }
    : (upstreamResolve ?? context.resolveRequest)(context, moduleName, platform);
module.exports = config;
