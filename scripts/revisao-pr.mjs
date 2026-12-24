#!/usr/bin/env node
// Revisão obrigatória dos PRs (README, seção "Revisão do Claude"), usada em revisao.yml.
//   plan:    decide se o PR precisa do Claude e grava mode, reason, diff... no GITHUB_OUTPUT.
//   publish: comenta os achados e sai com erro se o PR não pode ser mergeado.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

import { RELEASE_BRANCH } from './lib/changes.mjs';
import {
  INLINE_MARK,
  LABEL_REVIEW,
  LABEL_WAIVE,
  commentableLines,
  countBlockers,
  diffHash,
  inlineBody,
  parseResult,
  parseState,
  planReview,
  summaryBody,
} from './lib/revisao.mjs';

const { env } = process;
const repo = env.GITHUB_REPOSITORY;
const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
const number = event.pull_request?.number;

const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...options });
function api(path, { method = 'GET', body } = {}) {
  const args = ['api', '-X', method, `repos/${repo}/${path}`];
  if (body) args.push('--input', '-');
  const out = run('gh', args, { input: body ? JSON.stringify(body) : undefined });
  return out ? JSON.parse(out) : null;
}
function apiList(path) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const batch = api(`${path}?per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}
const byAction = (comment) => comment.user?.login === 'github-actions[bot]';
const findSummary = () =>
  apiList(`issues/${number}/comments`).find((c) => byAction(c) && parseState(c.body));

function output(values) {
  for (const [key, value] of Object.entries(values)) {
    console.log(`${key}: ${value}`);
    appendFileSync(env.GITHUB_OUTPUT, `${key}=${value}\n`);
  }
}

function plan() {
  if (!number) {
    // Disparo da Action Release no branch de release, como em versao.yml.
    const release = env.GITHUB_REF === `refs/heads/${RELEASE_BRANCH}`;
    output({
      mode: release ? 'pass' : 'blocked',
      reason: release
        ? 'PR de release: só junta o que já foi revisado.'
        : `O disparo manual só vale para o branch ${RELEASE_BRANCH}.`,
    });
    return;
  }
  // HEAD é o merge de teste do PR; o primeiro pai é a base.
  const diff = diffHash(
    run('git', ['diff', '--binary', '--no-ext-diff', '--no-color', 'HEAD^1', 'HEAD']),
  );
  const files = run('git', ['diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD'])
    .split('\0')
    .filter(Boolean);
  const { mode, reason, blockers } = planReview({
    pr: api(`pulls/${number}`),
    action: event.action,
    files,
    diff,
    state: parseState(findSummary()?.body),
    hasToken: env.HAS_TOKEN === 'true',
  });
  output({ mode, reason, blockers: blockers ?? '', diff });
  // Com a análise vermelha, "Re-run failed jobs" decide de novo, e não só repete o veredito.
  if (mode === 'blocked') process.exitCode = 1;
}

function removeLabel(name) {
  try {
    api(`issues/${number}/labels/${name}`, { method: 'DELETE' });
  } catch {
    console.log(`Não removi o rótulo "${name}".`);
  }
}

function comment(result) {
  const sha = event.pull_request.head.sha;
  // Os comentários da revisão anterior saem, menos os que alguém respondeu.
  const inline = apiList(`pulls/${number}/comments`);
  const answered = new Set(inline.map((c) => c.in_reply_to_id));
  for (const old of inline) {
    if (byAction(old) && old.body.startsWith(INLINE_MARK) && !answered.has(old.id)) {
      api(`pulls/comments/${old.id}`, { method: 'DELETE' });
    }
  }
  const lines = new Map(
    apiList(`pulls/${number}/files`).map((f) => [f.filename, commentableLines(f.patch)]),
  );
  // Achado fora do diff não aceita comentário na linha: vai por extenso no resumo.
  const onLine = result.achados.filter((f) => lines.get(f.arquivo)?.has(f.linha));
  const elsewhere = result.achados.filter((f) => !onLine.includes(f));
  if (onLine.length > 0) {
    api(`pulls/${number}/reviews`, {
      method: 'POST',
      body: {
        commit_id: sha,
        event: 'COMMENT',
        comments: onLine.map((f) => ({
          path: f.arquivo,
          line: f.linha,
          side: 'RIGHT',
          body: inlineBody(f),
        })),
      },
    });
  }
  const body = [
    summaryBody({ result, diff: env.DIFF, sha }),
    ...elsewhere.map((f) => `\n\`${f.arquivo}:${f.linha}\`\n${inlineBody(f)}`),
  ].join('\n');
  const summary = findSummary();
  if (summary) api(`issues/comments/${summary.id}`, { method: 'PATCH', body: { body } });
  else api(`issues/${number}/comments`, { method: 'POST', body: { body } });
}

function finish(ok, message) {
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${message}\n`);
  console.log(ok ? message : `::error::${message}`);
  process.exitCode = ok ? 0 : 1;
}

function publish() {
  const { MODE, REASON } = env;
  const labels = event.pull_request?.labels.map((label) => label.name) ?? [];
  if (labels.includes(LABEL_REVIEW)) removeLabel(LABEL_REVIEW);
  if (event.action === 'synchronize' && labels.includes(LABEL_WAIVE)) removeLabel(LABEL_WAIVE);

  if (MODE === 'pass') return finish(true, REASON);
  if (MODE === 'blocked') return finish(false, REASON);
  let blockers;
  if (MODE === 'reuse') {
    blockers = Number(env.BLOCKERS);
  } else {
    const result = MODE === 'review' ? parseResult(env.RESULT) : null;
    if (!result) {
      return finish(
        false,
        'A revisão não terminou (erro ou limite da assinatura). Rode de novo com "Re-run jobs" ' +
          `ou com o rótulo "${LABEL_REVIEW}".`,
      );
    }
    comment(result);
    blockers = countBlockers(result.achados);
  }
  return finish(
    blockers === 0,
    blockers === 0
      ? 'Pode mergear.'
      : `Ajustar antes: ${blockers} problema(s) que bloqueiam. Veja o comentário no PR.`,
  );
}

if (process.argv[2] === 'plan') plan();
else if (process.argv[2] === 'publish') publish();
else throw new Error('Uso: revisao-pr.mjs plan|publish');
