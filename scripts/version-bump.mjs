#!/usr/bin/env node
// Ajusta a versão do app pelo tipo do PR (README, seção "Versionamento").
// Uso: npm run version:bump [-- feat|fix|...]. Sem argumento, usa o tipo do
// último commit. Parte sempre da versão da main, então pode rodar de novo
// depois de um merge da main.
import { readFileSync, writeFileSync } from 'node:fs';

import {
  BUMP_BY_TYPE,
  TYPES,
  baseRef,
  bumpVersion,
  parseType,
  prTitle,
  versionAt,
} from './lib/version.mjs';

const arg = process.argv[2];
const type = arg ? (TYPES.includes(arg) ? arg : null) : parseType(prTitle());
if (!type) {
  console.error(
    `version:bump: informe o tipo (${TYPES.join(', ')}), ex.: npm run version:bump -- feat`,
  );
  process.exit(1);
}

const base = baseRef();
const baseVersion = versionAt(base);
const version = bumpVersion(baseVersion, BUMP_BY_TYPE[type]);

function edit(file, update) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  update(data);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

edit('app.json', (data) => {
  data.expo.version = version;
});
edit('package.json', (data) => {
  data.version = version;
});
edit('package-lock.json', (data) => {
  data.version = version;
  if (data.packages?.['']) data.packages[''].version = version;
});

console.log(`version:bump: "${type}" -> ${version} (main em ${baseVersion}).`);
