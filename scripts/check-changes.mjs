#!/usr/bin/env node
// Confere o PR pelo tipo do título (README, seção "Versionamento"; RNF-10):
// - feat, fix, perf e refactor trazem um fragmento novo em .changes/ com o mesmo
//   incremento (npm run change);
// - docs, chore, test e ci não mexem no app e não trazem fragmento;
// - nenhum PR mexe na versão nem no CHANGELOG.md: isso é do PR de release.
// Título: PR_TITLE (CI) ou o último commit. Branch: HEAD_REF (CI) ou o atual.
import {
  BUMP_TYPES,
  RELEASE_BRANCH,
  bumpOf,
  isFragmentPath,
  parseFragment,
} from './lib/changes.mjs';
import { CHANGELOG } from './lib/changelog.mjs';
import {
  BUMP_BY_TYPE,
  TYPES,
  baseRef,
  changesTheApp,
  git,
  parseType,
  prTitle,
} from './lib/version.mjs';

function fail(message) {
  console.error(`check:changes: ${message}`);
  process.exit(1);
}

const base = baseRef();
let branch = process.env.HEAD_REF;
if (!branch) {
  try {
    branch = git('branch', '--show-current').trim();
  } catch {
    branch = '';
  }
}
const { HEAD_REPO, GITHUB_REPOSITORY } = process.env;
const isReleaseRepository = !GITHUB_REPOSITORY || HEAD_REPO === GITHUB_REPOSITORY;
if (branch === RELEASE_BRANCH && isReleaseRepository) {
  console.log('check:changes: PR de release, montado pela Action (scripts/release-pr.mjs).');
  process.exit(0);
}

const title = prTitle();
const type = parseType(title);
if (!type) {
  fail(
    `o título "${title}" precisa começar com um tipo: ${TYPES.join(', ')} ` +
      '(ex.: "feat: roleta com pesos", "fix(dedos): círculo fora do lugar").',
  );
}

/** Arquivos do PR com o status (A, M, D). Usa a base comum; sem histórico, a ponta da base. */
function changedFiles() {
  let out;
  try {
    out = git('diff', '--name-status', '--no-renames', `${base}...HEAD`);
  } catch {
    try {
      out = git('diff', '--name-status', '--no-renames', base, 'HEAD');
    } catch {
      fail(`não consegui comparar com ${base}; rode "git fetch origin main".`);
    }
  }
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split('\t');
      return { status: status[0], path };
    });
}

const files = changedFiles();
const paths = files.map((f) => f.path);

const versionOf = (ref, file) => {
  try {
    const data = JSON.parse(ref ? git('show', `${ref}:${file}`) : git('show', `HEAD:${file}`));
    return file === 'app.json' ? data.expo.version : data.version;
  } catch {
    return null;
  }
};
for (const file of ['app.json', 'package.json']) {
  if (paths.includes(file) && versionOf(base, file) !== versionOf(null, file)) {
    fail(
      `a versão em ${file} não muda no PR: ela sobe sozinha no PR de release. ` +
        'Desfaça a mudança da versão e descreva a novidade com "npm run change".',
    );
  }
}
if (paths.includes(CHANGELOG)) {
  fail(
    `o ${CHANGELOG} não muda no PR: o PR de release monta o arquivo a partir dos ` +
      'fragmentos. Desfaça a mudança e use "npm run change".',
  );
}

const fragments = files.filter((f) => isFragmentPath(f.path));
const removed = fragments.filter((f) => f.status === 'D');
if (removed.length > 0) {
  fail(
    `só o PR de release apaga fragmentos (${removed.map((f) => f.path).join(', ')}). ` +
      'Se a main andou, faça merge da main.',
  );
}

const parsed = fragments.map((f) => ({
  path: f.path,
  ...parseFragment(git('show', `HEAD:${f.path}`)),
}));
const bad = parsed.filter((f) => f.problems.length > 0);
if (bad.length > 0) {
  fail(bad.map((f) => `${f.path}: ${f.problems.join('; ')}`).join('\n'));
}

const bump = BUMP_BY_TYPE[type];
if (!bump) {
  const appFiles = paths.filter((file) => changesTheApp(base, file));
  if (appFiles.length > 0) {
    fail(
      `um PR "${type}" não pode mexer no app (${appFiles.slice(0, 5).join(', ')}). ` +
        `Use ${BUMP_TYPES.join(', ')} no título e rode "npm run change".`,
    );
  }
  if (parsed.length > 0) {
    fail(`um PR "${type}" não traz fragmento de novidades (${parsed[0].path}).`);
  }
  console.log(`check:changes ok: "${type}" não muda o app.`);
  process.exit(0);
}

if (parsed.length === 0) {
  fail(
    `um PR "${type}" traz a linha das Novidades num arquivo novo em .changes/. ` +
      `Rode: npm run change -- ${type} "Frase curta para quem usa o app."`,
  );
}
const fragmentBump = bumpOf(parsed.map((f) => f.type));
if (fragmentBump !== bump) {
  fail(
    `o título "${type}" sobe o ${bump}, mas os fragmentos sobem o ${fragmentBump}. ` +
      'Ajuste o tipo do título ou a linha "tipo:" do fragmento.',
  );
}

const lines = parsed.reduce((sum, f) => sum + f.items.length, 0);
console.log(
  `check:changes ok: "${type}" sobe o ${bump} no próximo PR de release ` +
    `(${parsed.length} fragmento(s), ${lines} linha(s)).`,
);
