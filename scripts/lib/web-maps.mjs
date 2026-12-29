// Mapas do código publicado (RNF-13): deixam a lista de erros mostrar o arquivo e a linha originais.
// O repositório é público, então os mapas não revelam nada novo; o código-fonte embutido sai deles.
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const MAPS_DIR = 'mapas';
export const MAPS_LIST = 'lista.json';
/** Quantos mapas ficam publicados, contando a atual. */
export const KEPT_VERSIONS = 10;

/** Só o que a lista usa: por módulo, a linha onde começa, o arquivo e o mapeamento. */
export function compactMap(map) {
  if (!Array.isArray(map.sections))
    throw new Error('Source map sem seções: o Metro mudou o formato.');
  return map.sections
    .filter(({ map: section }) => section.mappings && section.sources.length > 0)
    .map(({ offset, map: section }) => {
      if (offset.column !== 0 || section.sources.length !== 1) {
        throw new Error('Source map com mais de um módulo por seção: o Metro mudou o formato.');
      }
      return [offset.line, section.sources[0].replace(/^\//, ''), section.mappings];
    });
}

/** Tira os `.map` do export e grava `mapas/<versão>.json` e `mapas/lista.json`. */
export function writeWebMaps(dist, version) {
  const files = {};
  const maps = readdirSync(dist, { recursive: true }).filter((path) => path.endsWith('.js.map'));
  if (maps.length === 0) throw new Error('O export não gerou source maps.');
  for (const path of maps) {
    const mapPath = join(dist, path);
    const scriptPath = mapPath.slice(0, -'.map'.length);
    files[basename(scriptPath)] = compactMap(JSON.parse(readFileSync(mapPath, 'utf8')));
    // Sem o arquivo .map ao lado, o comentário só geraria pedidos perdidos.
    const script = readFileSync(scriptPath, 'utf8');
    writeFileSync(scriptPath, script.replace(/^\/\/# sourceMappingURL=.*$/m, ''));
    unlinkSync(mapPath);
  }
  mkdirSync(join(dist, MAPS_DIR), { recursive: true });
  writeFileSync(join(dist, MAPS_DIR, `${version}.json`), JSON.stringify(files));
  writeFileSync(join(dist, MAPS_DIR, MAPS_LIST), JSON.stringify([version]));
}

export function isDevBuild(value) {
  return typeof value === 'string' && /^dev-[a-f0-9]{40}$/.test(value);
}

/** Mantém os mapas mais recentes do mesmo ambiente, começando pelo atual. */
export function versionsToKeep(current, published) {
  const validKey = isDevBuild(current)
    ? isDevBuild
    : (value) => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
  const valid = Array.isArray(published) ? published.filter(validKey) : [];
  return [...new Set([current, ...valid])].slice(0, KEPT_VERSIONS);
}
