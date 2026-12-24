/**
 * Gera a versão web publicada (RF-15.1) em `dist/`, pronta para instalar e abrir sem internet:
 * 1. a fonte de ícones só com os usados no app, e o `expo export` como aplicativo de página única
 *    (WEB_EXPORT=1, ver app.config.js e metro.config.js);
 * 2. no index.html, o idioma e os links do manifesto e do ícone do iPhone (RF-15.4);
 * 3. `dist/sw.js` a partir de `scripts/web/sw.js`, com a lista de arquivos do export e uma
 *    versão tirada do conteúdo deles: cada build diferente vira uma versão nova (RF-15.5, RF-15.8).
 * Uso: npm run web:export
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { writeUsedIcons } from './lib/icons.mjs';

const DIST = 'dist';
// Fora do cache: cabeçalhos da Cloudflare, metadados do Expo e o próprio service worker.
const NOT_CACHED = new Set(['_headers', 'metadata.json', 'sw.js', 'index.html']);

const HEAD = [
  '<link rel="manifest" href="/manifest.webmanifest"/>',
  '<meta name="theme-color" content="#1A73D9"/>',
  '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>',
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-title" content="Auxiliar de Jogos"/>',
].join('');

await writeUsedIcons();

const result = spawnSync('npx', ['expo', 'export', '--platform', 'web'], {
  stdio: 'inherit',
  env: { ...process.env, WEB_EXPORT: '1' },
});
if (result.status !== 0) process.exit(result.status ?? 1);

const indexPath = join(DIST, 'index.html');
const html = readFileSync(indexPath, 'utf8');
if (!html.includes('</head>')) throw new Error('index.html sem </head>');
writeFileSync(
  indexPath,
  html.replace('<html lang="en">', '<html lang="pt-BR">').replace('</head>', `${HEAD}</head>`),
);

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

const files = listFiles(DIST)
  .map((path) => relative(DIST, path).split(sep).join('/'))
  .filter((path) => !NOT_CACHED.has(path))
  .sort();

const hash = createHash('sha256');
for (const path of [...files, 'index.html']) {
  hash.update(path);
  hash.update(readFileSync(join(DIST, path)));
}
const version = hash.digest('hex').slice(0, 12);

// O index.html entra como "/": é o endereço que a Cloudflare serve sem redirecionar.
const urls = ['/', ...files.map((path) => `/${path}`)];
const worker = readFileSync('scripts/web/sw.js', 'utf8')
  .replace("'__VERSAO__'", JSON.stringify(version))
  .replace('/* __ARQUIVOS__ */ []', JSON.stringify(urls));
writeFileSync(join(DIST, 'sw.js'), worker);

console.log(`Service worker: versão ${version}, ${urls.length} arquivos.`);
