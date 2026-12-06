#!/usr/bin/env node
// Confere se o PR sobe a versão do app (README, seção "Versionamento").
// - app.json (expo.version) e package.json precisam ter a mesma versão.
// - Se o PR muda algo além de docs (arquivos .md e docs/), a versão precisa ser
//   maior que a da branch base (padrão: origin/main; outra via BASE_REF).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const base = process.env.BASE_REF || 'origin/main';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

const appVersion = JSON.parse(readFileSync('app.json', 'utf8')).expo.version;
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;

function fail(message) {
  console.error(`check:version: ${message}`);
  process.exit(1);
}

function parse(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  if (!match) fail(`versão "${version}" não está no formato X.Y.Z`);
  return match.slice(1).map(Number);
}

function compare(a, b) {
  const [pa, pb] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

if (appVersion !== pkgVersion) {
  fail(`app.json (${appVersion}) e package.json (${pkgVersion}) têm versões diferentes`);
}

let baseVersion;
try {
  baseVersion = JSON.parse(git('show', `${base}:app.json`)).expo.version;
} catch {
  fail(`não consegui ler o app.json de ${base}; rode "git fetch origin main"`);
}

const changed = git('diff', '--name-only', base, 'HEAD').split('\n').filter(Boolean);
const docsOnly = changed.every((file) => file.endsWith('.md') || file.startsWith('docs/'));

if (changed.length === 0 || docsOnly) {
  console.log(`check:version ok: só docs mudaram, a versão pode ficar em ${appVersion}.`);
} else if (compare(appVersion, baseVersion) <= 0) {
  fail(
    `a versão ${appVersion} precisa ser maior que a de ${base} (${baseVersion}). ` +
      'Suba o patch (correção) ou o minor (funcionalidade nova) no app.json e no package.json.',
  );
} else {
  console.log(`check:version ok: ${baseVersion} -> ${appVersion}.`);
}
