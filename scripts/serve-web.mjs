/**
 * Serve a versão web exportada (`dist/`, de `npm run web:export`) como a Cloudflare serve
 * (RF-15.1): cabeçalhos do `dist/_headers` em todo arquivo e o index.html em qualquer rota.
 * Usado pelo teste de ponta a ponta do modo offline (e2e/offline.spec.ts) e para conferir a
 * página publicada sem precisar da Cloudflare. Uso: npm run web:serve [-- porta [pasta]]
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const PORT = Number(process.argv[2] ?? 8082);
const DIST = process.argv[3] ?? 'dist';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
};

// Só o bloco "/*" do _headers, o único que o projeto usa.
const headers = readFileSync(join(DIST, '_headers'), 'utf8')
  .split('\n')
  .filter((line) => /^\s+\S+:/.test(line))
  .map((line) => {
    const index = line.indexOf(':');
    return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
  });

createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let file = join(DIST, path);
  if (path.includes('..') || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(DIST, 'index.html');
  }
  for (const [name, value] of headers) res.setHeader(name, value);
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`Versão web em http://localhost:${PORT}`));
