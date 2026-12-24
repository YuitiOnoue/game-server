const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Migrações do Drizzle (.sql) e o CHANGELOG.md (tela Novidades, RNF-10) são importados pelo bundle.
config.resolver.sourceExts.push('sql', 'md');

// Prévia web (`npm run web`): o expo-sqlite usa WebAssembly e SharedArrayBuffer.
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

// Export da web: a fonte e o mapa de ícones trazem só os usados no app. Os arquivos são gerados
// pelo scripts/lib/icons.mjs logo antes do export; a prévia e o app nativo usam os completos.
if (process.env.WEB_EXPORT === '1') {
  const { resolveRequest } = config.resolver;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolve = resolveRequest ?? context.resolveRequest;
    const icons =
      /\/vendor\/react-native-vector-icons\/.*\/(MaterialCommunityIcons\.(?:ttf|json))$/;
    const file = platform === 'web' && moduleName.match(icons)?.[1];
    const target = file ? path.join(__dirname, 'node_modules/.cache/icones-web', file) : moduleName;
    return resolve(context, target, platform);
  };
}

const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhancedMiddleware = enhanceMiddleware
    ? enhanceMiddleware(middleware, metroServer)
    : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = config;
