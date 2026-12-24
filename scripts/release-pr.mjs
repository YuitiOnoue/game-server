#!/usr/bin/env node
// Mantém o PR de release (README, seção "Versionamento"; RNF-10). A cada push na main,
// junta os fragmentos de .changes/, sobe a versão pelo maior tipo (feat = minor, senão
// patch), põe a seção nova no topo do CHANGELOG.md e apaga os fragmentos, num commit
// feito pela API (assinado pelo GitHub) no branch release/proxima, refeito sempre a
// partir da main. O merge desse PR leva a versão nova para a main, e a Action Release
// cria a tag e o Release. Uso na Action release.yml. DRY_RUN=1 só mostra.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

import { CHANGELOG, formatChangelog, readChangelog } from './lib/changelog.mjs';
import { RELEASE_BRANCH, bumpOf, readFragments } from './lib/changes.mjs';
import { bumpVersion } from './lib/version.mjs';

const repo = process.env.GITHUB_REPOSITORY;
const owner = repo?.split('/')[0];
const dryRun = process.env.DRY_RUN === '1';
const VERSION_FILES = ['app.json', 'package.json', 'package-lock.json'];

const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
const git = (...args) => run('git', args);
function api(path, { method = 'GET', body } = {}) {
  const args = ['api', '-X', method, path];
  if (body) args.push('--input', '-');
  const out = run('gh', args, { input: body ? JSON.stringify(body) : undefined });
  return out ? JSON.parse(out) : null;
}
const tryApi = (...args) => {
  try {
    return api(...args);
  } catch {
    return null;
  }
};

const fragments = readFragments();
const openPr = dryRun
  ? null
  : (api(`repos/${repo}/pulls?state=open&head=${owner}:${RELEASE_BRANCH}`)[0] ?? null);

if (fragments.length === 0) {
  if (openPr) {
    api(`repos/${repo}/pulls/${openPr.number}`, { method: 'PATCH', body: { state: 'closed' } });
    console.log(`release-pr: sem fragmentos; PR #${openPr.number} fechado.`);
  } else {
    console.log('release-pr: sem fragmentos em .changes/; nada a fazer.');
  }
  process.exit(0);
}
const bad = fragments.filter((f) => f.problems.length > 0);
if (bad.length > 0) {
  console.error(bad.map((f) => `release-pr: ${f.path}: ${f.problems.join('; ')}`).join('\n'));
  process.exit(1);
}

// Ordem de entrada na main e o PR de cada fragmento, pelo commit que criou o arquivo.
for (const fragment of fragments) {
  const [time = '0', subject = ''] = git(
    'log',
    '--diff-filter=A',
    '--format=%ct%x09%s',
    '-1',
    '--',
    fragment.path,
  )
    .trim()
    .split('\t');
  fragment.time = Number(time);
  fragment.pr = /\(#(\d+)\)$/.exec(subject)?.[1] ?? null;
}
fragments.sort((a, b) => a.time - b.time || a.path.localeCompare(b.path));

const baseVersion = JSON.parse(readFileSync('app.json', 'utf8')).expo.version;
const bump = bumpOf(fragments.map((f) => f.type));
const version = bumpVersion(baseVersion, bump);
const items = [...new Set(fragments.flatMap((f) => f.items))];

// Troca só o texto da versão: regravar o JSON inteiro desfaz a formatação do Prettier e
// derruba o format:check do PR de release.
function setVersion(file, isDone) {
  const text = readFileSync(file, 'utf8');
  // No package-lock.json, a versão do app aparece duas vezes no topo, antes das dependências.
  let left = file === 'package-lock.json' ? 2 : 1;
  const updated = text.replace(/"version": "[^"]*"/g, (match) =>
    left-- > 0 ? `"version": "${version}"` : match,
  );
  if (!isDone(JSON.parse(updated)))
    throw new Error(`release-pr: versão não encontrada em ${file}.`);
  writeFileSync(file, updated);
}
setVersion('app.json', (data) => data.expo.version === version);
setVersion('package.json', (data) => data.version === version);
setVersion(
  'package-lock.json',
  (data) => data.version === version && data.packages[''].version === version,
);
const changelog = readChangelog();
writeFileSync(
  CHANGELOG,
  formatChangelog({
    intro: changelog.intro,
    sections: [{ version, items }, ...changelog.sections.filter((s) => s.version !== version)],
  }),
);
for (const fragment of fragments) rmSync(fragment.path);

const prs = [...new Set(fragments.map((f) => f.pr).filter(Boolean))];
const title = `chore(release): versão ${version}`;
const body = [
  `Versão **${version}** (${bump === 'minor' ? 'funcionalidade nova' : 'correções'}; a main está em ${baseVersion}).`,
  '',
  'Novidades, que vão para o `CHANGELOG.md` e para a tela Novidades do app:',
  '',
  ...fragments.flatMap((f) => f.items.map((item) => `- ${item}${f.pr ? ` (#${f.pr})` : ''}`)),
  '',
  prs.length > 0 ? `PRs desta versão: ${prs.map((n) => `#${n}`).join(', ')}.` : '',
  '',
  `Ao fazer o merge (squash), a Action Release cria a tag \`v${version}\` e o Release. ` +
    'Este PR é refeito sozinho a cada merge na `main`: não edite à mão. Para mudar uma linha, ' +
    'edite o fragmento em `.changes/` num PR normal (README, "Versionamento").',
].join('\n');

if (dryRun) {
  console.log(git('status', '--short'));
  console.log(`${title}\n\n${body}`);
  process.exit(0);
}

// Commit pela API: blobs dos arquivos mudados e fragmentos apagados, sobre a árvore da main.
const mainSha = git('rev-parse', 'HEAD').trim();
const tree = [
  ...[...VERSION_FILES, CHANGELOG].map((path) => {
    const blob = api(`repos/${repo}/git/blobs`, {
      method: 'POST',
      body: { content: readFileSync(path).toString('base64'), encoding: 'base64' },
    });
    return { path, mode: '100644', type: 'blob', sha: blob.sha };
  }),
  ...fragments.map((f) => ({ path: f.path, mode: '100644', type: 'blob', sha: null })),
];
const created = api(`repos/${repo}/git/trees`, {
  method: 'POST',
  body: { base_tree: git('rev-parse', 'HEAD^{tree}').trim(), tree },
});

const current = tryApi(`repos/${repo}/git/ref/heads/${RELEASE_BRANCH}`);
const currentCommit = current ? tryApi(`repos/${repo}/git/commits/${current.object.sha}`) : null;
if (currentCommit?.tree.sha === created.sha && currentCommit.parents[0]?.sha === mainSha) {
  console.log(`release-pr: ${RELEASE_BRANCH} já está com a versão ${version}.`);
} else {
  const commit = api(`repos/${repo}/git/commits`, {
    method: 'POST',
    body: { message: title, tree: created.sha, parents: [mainSha] },
  });
  if (current) {
    api(`repos/${repo}/git/refs/heads/${RELEASE_BRANCH}`, {
      method: 'PATCH',
      body: { sha: commit.sha, force: true },
    });
  } else {
    api(`repos/${repo}/git/refs`, {
      method: 'POST',
      body: { ref: `refs/heads/${RELEASE_BRANCH}`, sha: commit.sha },
    });
  }
  console.log(`release-pr: ${RELEASE_BRANCH} em ${commit.sha.slice(0, 7)} (${version}).`);
}

if (openPr) {
  api(`repos/${repo}/pulls/${openPr.number}`, { method: 'PATCH', body: { title, body } });
  console.log(`release-pr: PR #${openPr.number} atualizado.`);
} else {
  let pr;
  try {
    pr = api(`repos/${repo}/pulls`, {
      method: 'POST',
      body: { title, body, head: RELEASE_BRANCH, base: 'main' },
    });
  } catch (error) {
    console.error(
      'release-pr: não consegui abrir o PR. Ligue "Allow GitHub Actions to create and approve ' +
        'pull requests" em Settings → Actions → General, ou abra o PR do branch ' +
        `${RELEASE_BRANCH} à mão.`,
    );
    throw error;
  }
  tryApi(`repos/${repo}/issues/${pr.number}/assignees`, {
    method: 'POST',
    body: { assignees: [owner] },
  });
  tryApi(`repos/${repo}/issues/${pr.number}/labels`, {
    method: 'POST',
    body: { labels: ['tipo: chore'] },
  });
  console.log(`release-pr: PR #${pr.number} aberto.`);
}

// PRs criados pelo GITHUB_TOKEN podem ficar aguardando aprovação. O dispatch
// roda os checks no commit do branch de release, inclusive ao repetir a Action.
for (const workflow of ['ci.yml', 'versao.yml', 'revisao.yml']) {
  api(`repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    body: { ref: RELEASE_BRANCH },
  });
  console.log(`release-pr: ${workflow} disparado em ${RELEASE_BRANCH}.`);
}
