const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The ONNX engine of the vision page (`src/features/diagnosis/vision`) is a file, not a module.
config.resolver.assetExts.push('wasm');
config.resolver.sourceExts = config.resolver.sourceExts.filter((ext) => ext !== 'wasm');

const SAFE_DOM_WEBVIEW_PATH = path.resolve(
  __dirname,
  'src/features/diagnosis/vision/SafeDomWebView.tsx'
);
const EXPO_DOM_WEBVIEW_ORIGIN =
  /[\\/]expo[\\/](?:build|src)[\\/]dom[\\/]webview[\\/]ExpoDOMWebView\.(?:js|ts|tsx)$/;
const defaultResolveRequest = config.resolver.resolveRequest;

// Only intercept Expo's wrapper so SafeDomWebView can still import the real `@expo/dom-webview`.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === '@expo/dom-webview' &&
    EXPO_DOM_WEBVIEW_ORIGIN.test(context.originModulePath)
  ) {
    return { type: 'sourceFile', filePath: SAFE_DOM_WEBVIEW_PATH };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
