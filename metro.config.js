const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const USED_VECTOR_ICON_FONTS = new Set(['Ionicons.ttf', 'Feather.ttf']);
const FALLBACK_ICON_FONT_PATH = require.resolve(
  '@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf'
);

config.resolver = config.resolver || {};
const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    platform !== 'web' &&
    moduleName.endsWith('.ttf') &&
    context.originModulePath.includes(`${path.sep}@expo${path.sep}vector-icons${path.sep}`)
  ) {
    const fontName = path.basename(moduleName);
    if (!USED_VECTOR_ICON_FONTS.has(fontName)) {
      return {
        type: 'sourceFile',
        filePath: FALLBACK_ICON_FONT_PATH,
      };
    }
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
