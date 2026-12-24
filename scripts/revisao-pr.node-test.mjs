import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  applyConfirmation,
  checkQuotes,
  commentableLines,
  findQuote,
  parseResult,
  parseState,
  planReview,
  summaryBody,
} from './lib/revisao.mjs';

const REPO = 'dono/app';
const finding = {
  gravidade: 'bloqueia',
  arquivo: 'src/a.ts',
  linha: 2,
  trecho: 'b',
  titulo: 'Convidado fica preso',
  descricao: 'Avise o @codex.',
};

function plan({ labels = [], ref = 'codex/x', headRepo = REPO, ...rest } = {}) {
  return planReview({
    pr: {
      labels: labels.map((name) => ({ name })),
      head: { ref, repo: headRepo && { full_name: headRepo } },
      base: { repo: { full_name: REPO } },
    },
    files: ['src/a.ts'],
    state: null,
    hasToken: true,
    ...rest,
  }).mode;
}

test('cada PR tem uma revisão só, e outra depende do rótulo', () => {
  assert.equal(plan(), 'review');
  assert.equal(plan({ state: { blockers: 0 } }), 'reuse');
  assert.equal(plan({ state: { blockers: 1 }, hasToken: false }), 'reuse');
  assert.equal(plan({ state: { blockers: 1 }, labels: ['revisar'] }), 'review');
});

test('só o PR de release do próprio repositório passa sem revisão', () => {
  assert.equal(plan({ ref: 'release/proxima' }), 'pass');
  assert.equal(plan({ ref: 'release/proxima', headRepo: 'outro/app' }), 'review');
  assert.equal(plan({ ref: 'release/proxima', headRepo: null }), 'review');
});

test('só documentação passa, mas o CHANGELOG.md e código não', () => {
  assert.equal(plan({ files: ['docs/a.md', 'README.md'] }), 'pass');
  assert.equal(plan({ files: ['CHANGELOG.md'] }), 'review');
  assert.equal(plan({ files: ['docs/a.md', 'src/a.ts'] }), 'review');
  assert.equal(plan({ files: [] }), 'review');
});

test('a dispensa libera o PR sem chamar o Claude', () => {
  const labels = ['revisao-dispensada'];
  assert.equal(plan({ labels, hasToken: false }), 'pass');
  assert.equal(plan({ labels, state: { blockers: 1 } }), 'pass');
});

test('sem o segredo o PR não é aprovado', () => {
  assert.equal(plan({ hasToken: false }), 'blocked');
});

test('resposta fora do formato não vira aprovação', () => {
  for (const json of ['', '{}', 'null', '{"resumo":"ok"}', '{"resumo":"ok","achados":[{}]}']) {
    assert.equal(parseResult(json), null, json);
  }
  assert.ok(parseResult(JSON.stringify({ resumo: 'ok', achados: [finding] })));
});

test('o estado só vale na primeira linha do comentário', () => {
  const body = summaryBody({ result: { resumo: 'ok', achados: [finding] }, sha: 'abc' });
  assert.deepEqual(parseState(body), { blockers: 1 });
  assert.equal(parseState(`x\n${body}`), null);
});

test('linhas comentáveis são as do lado novo do patch', () => {
  const patch = '@@ -1,3 +1,3 @@\n a\n-b\n+c\n d\n@@ -10 +20,2 @@ f\n x\n+y\n\\ No newline';
  assert.deepEqual(
    [...commentableLines(patch)],
    [
      [1, 'a'],
      [2, 'c'],
      [3, 'd'],
      [20, 'x'],
      [21, 'y'],
    ],
  );
});

test('trecho inventado derruba o achado, e o verdadeiro acerta a linha', () => {
  const script = 'set -e\n  sudo timeout "$1" "$(command -v node)" cli.js\nfim\n';
  const at = (trecho, linha, arquivo = 'a.sh') => ({ ...finding, arquivo, linha, trecho });
  const invented = at('"$(command -v node)" node cli.js', 2);
  const real = at('sudo timeout "$1"  "$(command -v node)" cli.js', 9);
  const result = checkQuotes(
    { resumo: 'ok', achados: [invented, real, at('fim', 3, 'nao-existe.sh'), at(' ', 1)] },
    (path) => (path === 'a.sh' ? script : null),
  );
  assert.deepEqual(result.achados, [{ ...real, linha: 2 }]);
  assert.equal(result.descartados.length, 3);
});

test('entre trechos iguais vale a linha mais perto', () => {
  const lines = [
    [1, 'x'],
    [5, 'x'],
    [9, 'x'],
  ];
  assert.equal(findQuote(lines, 'x', 6), 5);
});

test('só o bloqueio confirmado continua, e conferência incompleta não aprova', () => {
  const tip = { ...finding, gravidade: 'sugestao' };
  const other = { ...finding, titulo: 'Outro' };
  const result = { resumo: 'x', achados: [tip, finding, other], descartados: [] };
  const json = (...values) =>
    JSON.stringify({ vereditos: values.map((confirmado, indice) => ({ indice, confirmado })) });
  assert.deepEqual(applyConfirmation(result, json(false, true)).achados, [tip, other]);
  assert.deepEqual(applyConfirmation(result, json(false, true)).descartados, [finding]);
  for (const bad of ['', '{}', json(true), '{"vereditos":[null]}']) {
    assert.equal(applyConfirmation(result, bad), null, bad);
  }
  const clean = { ...result, achados: [tip] };
  assert.equal(applyConfirmation(clean, ''), clean);
});

/** Roda o publish com um `gh` falso que devolve listas e anota as gravações. */
function publish(t, { env, labels = [], comments = [], inline = [], reject = false }) {
  const dir = mkdtempSync(join(tmpdir(), 'revisao-pr-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const lists = {
    [`repos/${REPO}/issues/7/comments`]: comments,
    [`repos/${REPO}/pulls/7/comments`]: inline,
    [`repos/${REPO}/pulls/7/files`]: [{ filename: 'src/a.ts', patch: '@@ -1 +1,2 @@\n a\n+b' }],
  };
  writeFileSync(join(dir, 'lists.json'), JSON.stringify(lists));
  writeFileSync(
    join(dir, 'gh'),
    `#!${process.execPath}
const fs = require('node:fs');
const [, , , , method, path] = process.argv;
if (method === 'GET') {
  const lists = JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, 'lists.json'))}, 'utf8'));
  console.log(JSON.stringify(lists[path.split('?')[0]]));
} else {
  const body = process.argv.includes('--input') ? JSON.parse(fs.readFileSync(0, 'utf8')) : null;
  fs.appendFileSync(${JSON.stringify(join(dir, 'log'))}, JSON.stringify({ method, path, body }) + '\\n');
  if (${reject} && path.endsWith('/reviews')) process.exit(1);
}
`,
  );
  chmodSync(join(dir, 'gh'), 0o755);
  writeFileSync(join(dir, 'log'), '');
  writeFileSync(
    join(dir, 'event.json'),
    JSON.stringify({
      pull_request: {
        number: 7,
        head: { sha: 'abcdef123' },
        labels: labels.map((name) => ({ name })),
      },
    }),
  );
  const script = fileURLToPath(new URL('./revisao-pr.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, 'publish'], {
    encoding: 'utf8',
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_REPOSITORY: REPO,
      GITHUB_EVENT_PATH: join(dir, 'event.json'),
      ...env,
    },
  });
  const calls = readFileSync(join(dir, 'log'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  return { status: result.status, calls, stderr: result.stderr };
}

const CONFIRMED = '{"vereditos":[{"indice":0,"confirmado":true}]}';
const reviewed = { resumo: 'Vai quebrar.', achados: [finding], descartados: [] };

test('publish libera o PR quando a segunda análise derruba o bloqueio', (t) => {
  const { status, calls } = publish(t, {
    env: {
      MODE: 'review',
      RESULT: JSON.stringify(reviewed),
      CONFIRMATION: CONFIRMED.replace('true', 'false'),
    },
  });
  assert.equal(status, 0);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.body, /pode mergear[\s\S]*não confirmou/);
  assert.ok(!calls[0].body.body.includes('Vai quebrar.'));
});

test('publish trava se faltar a segunda análise', (t) => {
  const env = { MODE: 'review', RESULT: JSON.stringify(reviewed) };
  assert.equal(publish(t, { env }).status, 1);
});

test('publish põe tudo no resumo se o GitHub recusar a linha', (t) => {
  const { status, calls } = publish(t, {
    env: { MODE: 'review', RESULT: JSON.stringify(reviewed), CONFIRMATION: CONFIRMED },
    reject: true,
  });
  assert.equal(status, 1);
  assert.match(calls.at(-1).body.body, /src\/a\.ts:2`\n<!-- revisao-do-claude:linha -->/);
});

test('publish comenta na linha, põe o resto no resumo e trava o merge', (t) => {
  const far = {
    ...finding,
    linha: 99,
    trecho: 'z',
    titulo: 'Longe do diff',
    gravidade: 'sugestao',
  };
  const bot = { login: 'github-actions[bot]' };
  const mark = '<!-- revisao-do-claude:linha -->';
  const { status, calls, stderr } = publish(t, {
    env: {
      MODE: 'review',
      RESULT: JSON.stringify({ resumo: 'ok', achados: [far, finding], descartados: [] }),
      CONFIRMATION: CONFIRMED,
    },
    labels: ['revisar'],
    inline: [
      { id: 1, user: bot, body: mark },
      { id: 2, user: bot, body: mark },
      { id: 3, user: { login: 'dono' }, body: 'resposta', in_reply_to_id: 2 },
    ],
  });
  assert.equal(status, 1, stderr);
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path.replace(`repos/${REPO}/`, '')}`),
    [
      'DELETE issues/7/labels/revisar',
      'DELETE pulls/comments/1',
      'POST pulls/7/reviews',
      'POST issues/7/comments',
    ],
  );
  assert.equal(calls[2].body.comments.length, 1);
  assert.ok(!calls[2].body.comments[0].body.includes('@codex'));
  assert.match(calls[3].body.body, /ajustar antes[\s\S]*src\/a\.ts:99/);
});

test('publish atualiza o resumo e libera quando só há sugestão', (t) => {
  const body = summaryBody({ result: { resumo: 'x', achados: [] }, sha: 'abc' });
  const { status, calls } = publish(t, {
    env: { MODE: 'review', RESULT: JSON.stringify({ resumo: 'ok', achados: [] }) },
    comments: [
      { id: 4, user: { login: 'alguem' }, body },
      { id: 5, user: { login: 'github-actions[bot]' }, body },
    ],
  });
  assert.equal(status, 0);
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    [`PATCH repos/${REPO}/issues/comments/5`],
  );
});

test('publish repete o veredito reaproveitado e trava se a análise falhou', (t) => {
  assert.equal(publish(t, { env: { MODE: 'pass', REASON: 'docs' } }).status, 0);
  assert.equal(publish(t, { env: { MODE: 'reuse', BLOCKERS: '0' } }).status, 0);
  assert.equal(publish(t, { env: { MODE: 'reuse', BLOCKERS: '2' } }).status, 1);
  assert.equal(publish(t, { env: { MODE: 'reuse', BLOCKERS: 'x' } }).status, 1);
  assert.equal(publish(t, { env: { MODE: 'review', RESULT: '' } }).status, 1);
  assert.equal(publish(t, { env: { MODE: '' } }).status, 1);
  assert.equal(publish(t, { env: { MODE: 'blocked', REASON: 'x' } }).status, 1);
});
