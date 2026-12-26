const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The ONNX engine of the vision page (`src/features/diagnosis/vision`) is a file, not a module.
config.resolver.assetExts.push('wasm');
config.resolver.sourceExts = config.resolver.sourceExts.filter((ext) => ext !== 'wasm');

module.exports = config;
