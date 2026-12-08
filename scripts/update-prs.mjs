#!/usr/bin/env node
// Depois de cada merge na main, atualiza os PRs abertos que ficaram com a versão
// velha ou com conflito só na versão e no CHANGELOG.md (README, "Versionamento"):
// faz o merge da main, roda o version:bump e grava o commit pela API do GitHub,
// que o assina. Conflito em qualquer outro arquivo fica para quem cuida do PR.
// Uso na Action atualizar-prs.yml. DRY_RUN=1 faz tudo menos gravar.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { BUMP_BY_TYPE, bumpVersion, parseType, versionAt } from './lib/version.mjs';

const VERSION_FILES = ['app.json', 'package.json', 'package-lock.json'];
const CHANGELOG = 'CHANGELOG.md';
const repo = process.env.GITHUB_REPOSITORY;
const dryRun = process.env.DRY_RUN === '1';
const only = process.env.PR_NUMBER ? Number(process.env.PR_NUMBER) : null;

const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
const git = (...args) => run('git', args);
const ok = (...args) => {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
};
function api(path, { method = 'GET', body } = {}) {
  const args = ['api', '-X', method, path];
  if (body) args.push('--input', '-');
  const out = run('gh', args, { input: body ? JSON.stringify(body) : undefined });
  return out ? JSON.parse(out) : null;
}

/** Conflito em que os dois lados só diferem nas linhas "version": fica com a da main. */
function resolveVersionOnly(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const result = [];
  let ours = null;
  let theirs = null;
  for (const line of lines) {
    if (line.startsWith('<<<<<<< ')) ours = [];
    else if (line.startsWith('=======') && ours && theirs === null) theirs = [];
    else if (line.startsWith('>>>>>>> ') && theirs) {
      if (ours.length !== theirs.length) return false;
      const isVersion = (l) => /^\s*"version": "[^"]*",?$/.test(l);
      if (ours.some((l, i) => l !== theirs[i] && !(isVersion(l) && isVersion(theirs[i])))) {
        return false;
      }
      result.push(...theirs);
      ours = theirs = null;
    } else if (theirs) theirs.push(line);
    else if (ours) ours.push(line);
    else result.push(line);
  }
  writeFileSync(file, result.join('\n'));
  return true;
}

/** Faz o merge da main no PR. Devolve o motivo se não der para resolver sozinho. */
function mergeMain(bumps) {
  if (ok('merge', '--no-ff', '--no-commit', 'origin/main')) return null;
  const conflicts = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
  const others = conflicts.filter((f) => f !== CHANGELOG && !VERSION_FILES.includes(f));
  if (others.length > 0) return `conflito em ${others.join(', ')}`;
  for (const file of conflicts) {
    if (file === CHANGELOG) {
      // O version:bump remonta o CHANGELOG.md a partir da main e das linhas do PR.
      git('checkout', bumps ? '--ours' : '--theirs', '--', file);
    } else if (!resolveVersionOnly(file)) {
      return `conflito em ${file} além da versão`;
    }
    git('add', '--', file);
  }
  return null;
}

/** Grava o resultado do merge como um commit da API (assinado pelo GitHub). */
function pushMerge(pr, version) {
  const mainSha = git('rev-parse', 'origin/main').trim();
  const changed = git('diff', '--cached', '--name-status', '--no-renames', 'origin/main')
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'));
  const tree = changed.map(([status, path]) => {
    if (status === 'D') return { path, mode: '100644', type: 'blob', sha: null };
    const [mode] = git('ls-files', '-s', '--', path).split(' ');
    const content = readFileSync(path).toString('base64');
    const blob = api(`repos/${repo}/git/blobs`, {
      method: 'POST',
      body: { content, encoding: 'base64' },
    });
    return { path, mode, type: 'blob', sha: blob.sha };
  });
  const mainTree = git('rev-parse', 'origin/main^{tree}').trim();
  const created = api(`repos/${repo}/git/trees`, {
    method: 'POST',
    body: { base_tree: mainTree, tree },
  });
  const local = git('write-tree').trim();
  if (created.sha !== local)
    throw new Error(`árvore diferente da local (${created.sha} ≠ ${local})`);
  const commit = api(`repos/${repo}/git/commits`, {
    method: 'POST',
    body: {
      message: `Merge da main e versão ${version} (automático)`,
      tree: created.sha,
      parents: [pr.head.sha, mainSha],
    },
  });
  api(`repos/${repo}/git/refs/heads/${pr.head.ref}`, {
    method: 'PATCH',
    body: { sha: commit.sha, force: false },
  });
  // Push feito com o token da Action não dispara outras Actions: dispara a CI à mão.
  for (const workflow of ['ci.yml', 'versao.yml']) {
    api(`repos/${repo}/actions/workflows/${workflow}/dispatches`, {
      method: 'POST',
      body: {
        ref: pr.head.ref,
        inputs: workflow === 'versao.yml' ? { pr: String(pr.number) } : {},
      },
    });
  }
  return commit.sha;
}

function updatePr(pr) {
  const type = parseType(pr.title);
  if (!type) return 'título sem tipo';
  git(
    'fetch',
    '--quiet',
    'origin',
    `+refs/heads/${pr.head.ref}:refs/remotes/origin/${pr.head.ref}`,
  );
  const head = `origin/${pr.head.ref}`;
  if (git('rev-parse', head).trim() !== pr.head.sha) return 'branch mudou durante a leitura';
  if (ok('merge-base', '--is-ancestor', 'origin/main', head)) return 'já está em dia com a main';

  const bumps = Boolean(BUMP_BY_TYPE[type]);
  const expected = bumpVersion(versionAt('origin/main'), BUMP_BY_TYPE[type]);
  const clean = ok('merge-tree', '--write-tree', 'origin/main', head);
  if (clean && versionAt(head) === expected) return 'sem conflito e com a versão certa';

  git('checkout', '--quiet', '--detach', head);
  try {
    const problem = mergeMain(bumps);
    if (problem) return problem;
    run('node', ['scripts/version-bump.mjs', type], {
      env: { ...process.env, BASE_REF: 'origin/main', PR_TITLE: pr.title },
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    git('add', '--', CHANGELOG, ...VERSION_FILES);
    if (dryRun) return `atualizaria para ${expected} (DRY_RUN)`;
    return `atualizado para ${expected} (${pushMerge(pr, expected).slice(0, 7)})`;
  } finally {
    ok('merge', '--abort');
    git('reset', '--quiet', '--hard');
    git('checkout', '--quiet', '--detach', 'origin/main');
  }
}

git('fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');
const pulls = [];
for (let page = 1; ; page += 1) {
  const batch = api(`repos/${repo}/pulls?state=open&base=main&per_page=100&page=${page}`);
  pulls.push(...batch);
  if (batch.length < 100) break;
}
let failed = false;
for (const pr of pulls) {
  if (only && pr.number !== only) continue;
  if (pr.head.repo?.full_name !== repo) continue; // PR de fork: sem permissão de escrita.
  let outcome;
  try {
    outcome = updatePr(pr);
  } catch (error) {
    failed = true;
    outcome = `erro: ${error.message.split('\n')[0]}`;
  }
  console.log(`#${pr.number} ${pr.title}: ${outcome}`);
}
if (failed) process.exit(1);
