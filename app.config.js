// Versão web publicada (RF-15.1): o export para a Cloudflare sai como aplicativo de página única.
// O servidor de desenvolvimento continua com "server", que aplica os cabeçalhos COOP/COEP do
// metro.config.js (o expo-sqlite precisa deles no navegador); no modo "single" eles não chegam
// à página. Uso: WEB_EXPORT=1 npx expo export --platform web
module.exports = ({ config }) =>
  process.env.WEB_EXPORT === '1' ? { ...config, web: { ...config.web, output: 'single' } } : config;
