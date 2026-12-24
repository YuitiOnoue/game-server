/**
 * Antes de publicar (job deploy-web), traz da versão web no ar os mapas das versões anteriores:
 * cada publicação troca todos os arquivos, e um erro pode vir de quem ainda não atualizou (RNF-13).
 * Falhar aqui não impede a publicação: só deixa sem tradução os erros daquelas versões.
 * Uso, depois do `npm run web:export`: node scripts/keep-web-maps.mjs [endereço]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { MAPS_DIR, MAPS_LIST, versionsToKeep } from './lib/web-maps.mjs';

const SITE = process.argv[2] ?? 'https://auxiliar-jogos.yuiti-onoue.workers.dev';
const listPath = join('dist', MAPS_DIR, MAPS_LIST);
const [current] = JSON.parse(readFileSync(listPath, 'utf8'));

/** Um arquivo que não existe volta como o index.html, que não é JSON. */
async function download(name) {
  const response = await fetch(`${SITE}/${MAPS_DIR}/${name}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const published = await download(MAPS_LIST).catch((error) => {
  console.warn(`Mapas anteriores: nenhum encontrado (${error.message}).`);
  return [];
});

const kept = [current];
for (const version of versionsToKeep(current, published).slice(1)) {
  try {
    const map = await download(`${version}.json`);
    writeFileSync(join('dist', MAPS_DIR, `${version}.json`), JSON.stringify(map));
    kept.push(version);
  } catch (error) {
    console.warn(`Mapa da versão ${version} não veio (${error.message}).`);
  }
}
writeFileSync(listPath, JSON.stringify(kept));
console.log(`Mapas publicados: ${kept.join(', ')}.`);
