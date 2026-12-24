// Ícones da versão web (RF-15.5): o conjunto Material Community Icons tem mais de 7 mil ícones e
// uma fonte de 1,3 MB; o export leva só os que aparecem no código. A lista sai do próprio código,
// a cada export, então usar um ícone novo não pede nenhum passo extra.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import subsetFont from 'subset-font';

const VENDOR = 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons';
/** O metro.config.js troca os arquivos completos pelos desta pasta no export da web. */
const OUTPUT = 'node_modules/.cache/icones-web';

/**
 * Nomes de ícones que aparecem como texto entre aspas no código. Pode incluir palavras que não são
 * ícones ali (ex.: 'check'): sobrar um ícone não custa quase nada, faltar deixaria um botão sem ele.
 */
export function iconNamesIn(source, glyphs) {
  const names = new Set();
  for (const [, , text] of source.matchAll(/(['"`])([a-z0-9-]+)\1/g)) {
    if (Object.hasOwn(glyphs, text)) names.add(text);
  }
  return names;
}

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Grava a fonte e o mapa de ícones só com os usados em `src/`. */
export async function writeUsedIcons() {
  const glyphs = JSON.parse(
    readFileSync(`${VENDOR}/glyphmaps/MaterialCommunityIcons.json`, 'utf8'),
  );
  const names = new Set();
  for (const file of sourceFiles('src')) {
    for (const name of iconNamesIn(readFileSync(file, 'utf8'), glyphs)) names.add(name);
  }
  if (names.size === 0) throw new Error('Nenhum ícone encontrado em src/.');

  const used = Object.fromEntries([...names].sort().map((name) => [name, glyphs[name]]));
  const text = String.fromCodePoint(...Object.values(used));
  const font = await subsetFont(readFileSync(`${VENDOR}/Fonts/MaterialCommunityIcons.ttf`), text, {
    targetFormat: 'truetype',
  });
  mkdirSync(OUTPUT, { recursive: true });
  writeFileSync(join(OUTPUT, 'MaterialCommunityIcons.json'), JSON.stringify(used));
  writeFileSync(join(OUTPUT, 'MaterialCommunityIcons.ttf'), font);
  console.log(`Ícones: ${names.size} usados, fonte com ${Math.round(font.length / 1024)} KB.`);
}
