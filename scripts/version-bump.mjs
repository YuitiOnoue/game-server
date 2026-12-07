#!/usr/bin/env node
// Ajusta a versão do app pelo tipo do PR e grava a linha do CHANGELOG.md
// (README, seção "Versionamento"; RNF-10).
// Uso: npm run version:bump [-- feat|fix|...] ["Frase curta para quem usa o app"].
// Sem tipo, usa o do último commit. Parte sempre da versão e do CHANGELOG.md da
// main, então pode rodar de novo depois de um merge da main: as linhas que o PR
// já tinha acrescentado vão para a seção da versão nova.
import { readFileSync, writeFileSync } from 'node:fs';

import {
  CHANGELOG,
  changelogAt,
  formatChangelog,
  itemProblems,
  readChangelog,
} from './lib/changelog.mjs';

import {
  BUMP_BY_TYPE,
  TYPES,
  baseRef,
  bumpVersion,
  compareVersions,
  parseType,
  prTitle,
  versionAt,
} from './lib/version.mjs';

function fail(message) {
  console.error(`version:bump: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const typeArg = TYPES.includes(args[0]) ? args.shift() : null;
const note = args.join(' ').trim();
const type = typeArg ?? parseType(prTitle());
if (!type) {
  fail(
    `informe o tipo (${TYPES.join(', ')}), ex.: npm run version:bump -- feat "Roleta com pesos."`,
  );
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

// CHANGELOG.md: seções da main + uma seção da versão nova com as linhas do PR.
let changelogNote = '';
if (BUMP_BY_TYPE[type]) {
  const current = readChangelog();
  const base = changelogAt(baseRef()) ?? {
    intro: current.intro,
    sections: current.sections.filter((s) => compareVersions(s.version, baseVersion) <= 0),
  };
  const released = new Set(base.sections.flatMap((s) => s.items));
  const items = [...new Set(current.sections.flatMap((s) => s.items))].filter(
    (item) => !released.has(item),
  );
  if (note && !items.includes(note)) items.push(note);
  const section = { version, items };
  const problems = itemProblems(section);
  if (items.length === 0) {
    fail(
      `escreva a linha do ${CHANGELOG} para quem usa o app, ex.: ` +
        `npm run version:bump -- ${type} "Roleta com pesos."`,
    );
  }
  writeFileSync(
    CHANGELOG,
    formatChangelog({ intro: current.intro || base.intro, sections: [section, ...base.sections] }),
  );
  changelogNote = ` ${CHANGELOG}: ${items.length} linha(s) em ${version}.`;
  if (problems.length > 0) console.warn(`version:bump: atenção: ${problems.join('; ')}.`);
}

console.log(`version:bump: "${type}" -> ${version} (main em ${baseVersion}).${changelogNote}`);
