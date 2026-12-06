#!/usr/bin/env node
// Confere se a versão do PR bate com o tipo do título (README, seção "Versionamento"):
// feat sobe o minor; fix, perf e refactor sobem o patch; docs, chore, test e ci
// não sobem e não podem mexer no app. Quem sobe a versão traz a linha dela no
// CHANGELOG.md (RNF-10). Título: PR_TITLE (CI) ou o último commit.
import { readFileSync } from 'node:fs';

import { CHANGELOG, changelogAt, itemProblems, readChangelog } from './lib/changelog.mjs';

import {
  BUMP_BY_TYPE,
  TYPES,
  baseRef,
  bumpVersion,
  changesTheApp,
  git,
  parseType,
  prTitle,
  versionAt,
} from './lib/version.mjs';

function fail(message) {
  console.error(`check:version: ${message}`);
  process.exit(1);
}

const base = baseRef();
const title = prTitle();
const type = parseType(title);
if (!type) {
  fail(
    `o título "${title}" precisa começar com um tipo: ${TYPES.join(', ')} ` +
      '(ex.: "feat: roleta com pesos", "fix(dedos): círculo fora do lugar").',
  );
}

const appVersion = JSON.parse(readFileSync('app.json', 'utf8')).expo.version;
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
if (appVersion !== pkgVersion) {
  fail(`app.json (${appVersion}) e package.json (${pkgVersion}) têm versões diferentes.`);
}

let baseVersion;
try {
  baseVersion = versionAt(base);
} catch {
  fail(`não consegui ler o app.json de ${base}; rode "git fetch origin main".`);
}

const bump = BUMP_BY_TYPE[type];
const expected = bumpVersion(baseVersion, bump);

if (!bump) {
  const appFiles = git('diff', '--name-only', base, 'HEAD')
    .split('\n')
    .filter(Boolean)
    .filter((file) => changesTheApp(base, file));
  if (appFiles.length > 0) {
    fail(
      `um PR "${type}" não pode mexer no app (${appFiles.slice(0, 5).join(', ')}). ` +
        'Use "fix" ou "feat" no título e rode "npm run version:bump".',
    );
  }
}

if (appVersion !== expected) {
  fail(
    `um PR "${type}" deve ter a versão ${expected} (a main está em ${baseVersion}), ` +
      `mas está em ${appVersion}. Rode "npm run version:bump".`,
  );
}

// CHANGELOG.md: a primeira seção é a versão do app; um PR que sobe a versão
// acrescenta a seção dela, com linhas curtas.
const changelog = readChangelog();
const top = changelog.sections[0];
if (!top || top.version !== appVersion) {
  fail(
    bump
      ? `o ${CHANGELOG} precisa começar pela seção "## ${appVersion}" com a linha deste PR. ` +
          `Rode: npm run version:bump -- ${type} "Frase curta para quem usa o app."`
      : `a primeira seção do ${CHANGELOG} deve ser a versão atual (${appVersion}), ` +
          `mas é ${top?.version ?? 'nenhuma'}.`,
  );
}
const baseTop = changelogAt(base)?.sections[0];
if (bump && baseTop?.version === appVersion) {
  fail(`a seção ${appVersion} do ${CHANGELOG} já existe na main. Rode "npm run version:bump".`);
}
if (bump) {
  const problems = itemProblems(top);
  if (problems.length > 0) fail(`${CHANGELOG}: ${problems.join('; ')}.`);
}

console.log(
  bump
    ? `check:version ok: "${type}" sobe o ${bump}, ${baseVersion} -> ${appVersion}.`
    : `check:version ok: "${type}" não muda a versão (${appVersion}).`,
);
