#!/usr/bin/env node
// Grava o fragmento de novidades do PR em .changes/ (README, seção "Versionamento"; RNF-10).
// Uso: npm run change -- feat|fix|perf|refactor "Frase curta para quem usa o app."
// O arquivo leva o nome do branch; rodar de novo no mesmo branch acrescenta a linha.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import {
  BUMP_TYPES,
  CHANGES_DIR,
  bumpOf,
  formatFragment,
  fragmentName,
  parseFragment,
} from './lib/changes.mjs';

function fail(message) {
  console.error(`change: ${message}`);
  process.exit(1);
}

const [type, ...words] = process.argv.slice(2);
const note = words.join(' ').trim();
if (!BUMP_TYPES.includes(type) || !note) {
  fail(
    `informe o tipo (${BUMP_TYPES.join(', ')}) e a frase, ` +
      'ex.: npm run change -- feat "Roleta com pesos." ' +
      '(PRs docs, chore, test e ci não levam fragmento).',
  );
}

let branch = '';
try {
  branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
} catch {
  // Fora de um repositório git: usa o nome padrão.
}
const path = `${CHANGES_DIR}/${fragmentName(branch)}.md`;

let items = [note];
let finalType = type;
if (existsSync(path)) {
  const current = parseFragment(readFileSync(path, 'utf8'));
  items = [...current.items.filter((item) => item !== note), note];
  if (current.type && bumpOf([current.type]) === 'minor' && bumpOf([type]) !== 'minor') {
    finalType = current.type;
  }
}

const { problems } = parseFragment(formatFragment(finalType, items));
mkdirSync(CHANGES_DIR, { recursive: true });
writeFileSync(path, formatFragment(finalType, items));
console.log(`change: ${path} ("${finalType}", ${items.length} linha(s)).`);
if (problems.length > 0) console.warn(`change: atenção: ${problems.join('; ')}.`);
