// Regras da revisão obrigatória dos PRs (README, seção "Revisão do Claude").
import { createHash } from 'node:crypto';

import { RELEASE_BRANCH } from './changes.mjs';

export const LABEL_REVIEW = 'revisar';
export const LABEL_WAIVE = 'revisao-dispensada';
export const INLINE_MARK = '<!-- revisao-do-claude:linha -->';
const STATE = /^<!-- revisao-do-claude (\{[^\n]*\}) -->/;

/** Identifica o conteúdo do diff. Não muda quando a main anda sem mexer nos mesmos trechos. */
export function diffHash(diff) {
  const content = diff
    .split('\n')
    .filter((line) => !line.startsWith('index '))
    .map((line) => (line.startsWith('@@ ') ? '@@' : line))
    .join('\n');
  return createHash('sha256').update(content).digest('hex');
}

/** Mesma regra da CI: só .md, fora o CHANGELOG.md, que aparece no app. */
export function isDocsOnly(files) {
  return files.length > 0 && files.every((f) => f.endsWith('.md') && f !== 'CHANGELOG.md');
}

export function parseState(body) {
  const match = STATE.exec(body ?? '');
  if (!match) return null;
  try {
    const state = JSON.parse(match[1]);
    return typeof state.diff === 'string' && Number.isInteger(state.blockers) ? state : null;
  } catch {
    return null;
  }
}

/**
 * Decide o que fazer com o PR. `mode`: 'pass' (não precisa de revisão), 'reuse' (o diff já
 * tem veredito), 'review' (chamar o Claude) ou 'blocked' (precisa de revisão, mas não dá).
 */
export function planReview({ pr, action, files, diff, state, hasToken }) {
  const labels = pr.labels.map((label) => label.name);
  const sameRepo = pr.head.repo?.full_name === pr.base.repo.full_name;
  if (sameRepo && pr.head.ref === RELEASE_BRANCH) {
    return { mode: 'pass', reason: 'PR de release: só junta o que já foi revisado.' };
  }
  // A dispensa vale para o código que o Yuiti viu: commit novo pede revisão de novo.
  if (labels.includes(LABEL_WAIVE) && action !== 'synchronize') {
    return { mode: 'pass', reason: `Revisão dispensada pelo rótulo "${LABEL_WAIVE}".` };
  }
  if (isDocsOnly(files)) return { mode: 'pass', reason: 'PR só de documentação.' };
  if (state?.diff === diff && !labels.includes(LABEL_REVIEW)) {
    return {
      mode: 'reuse',
      blockers: state.blockers,
      reason: 'O diff é o mesmo da última revisão: vale o veredito dela.',
    };
  }
  if (!hasToken) {
    return {
      mode: 'blocked',
      reason:
        'Sem acesso ao segredo CLAUDE_CODE_OAUTH_TOKEN. Confira se ele está salvo. Em PR do ' +
        `Dependabot, ponha o rótulo "${LABEL_REVIEW}"; em PR de fork, só "${LABEL_WAIVE}" libera.`,
    };
  }
  return { mode: 'review', reason: 'Diff novo: o Claude vai revisar.' };
}

/** Valida a resposta do Claude. Resposta fora do formato nunca vira aprovação. */
export function parseResult(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  const valid =
    typeof data?.resumo === 'string' &&
    Array.isArray(data.achados) &&
    data.achados.every(
      (f) =>
        ['bloqueia', 'sugestao'].includes(f?.gravidade) &&
        Number.isInteger(f.linha) &&
        [f.arquivo, f.titulo, f.descricao].every((text) => typeof text === 'string'),
    );
  return valid ? data : null;
}

/** Linhas do lado novo que aceitam comentário, a partir do patch da API do GitHub. */
export function commentableLines(patch) {
  const lines = new Set();
  let current = 0;
  for (const line of (patch ?? '').split('\n')) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(line);
    if (hunk) current = Number(hunk[1]);
    else if (line.startsWith('+') || line.startsWith(' ')) lines.add(current++);
  }
  return lines;
}

// Sem isto, um "@codex" ou "@pessoa" no texto do Claude viraria menção de verdade.
const plain = (text) => text.replace(/@(?=\w)/g, '@\u200b');
const icon = (finding) => (finding.gravidade === 'bloqueia' ? '🔴 Bloqueia' : '🟡 Sugestão');

export function inlineBody(finding) {
  return `${INLINE_MARK}\n**${icon(finding)}: ${plain(finding.titulo)}**\n\n${plain(finding.descricao)}`;
}

export function countBlockers(findings) {
  return findings.filter((f) => f.gravidade === 'bloqueia').length;
}

/** Comentário único do PR: estado escondido na 1ª linha, veredito e os achados. */
export function summaryBody({ result, diff, sha }) {
  const blockers = countBlockers(result.achados);
  const findings = [...result.achados].sort((a, b) => a.gravidade.localeCompare(b.gravidade));
  return [
    `<!-- revisao-do-claude ${JSON.stringify({ diff, blockers })} -->`,
    `## Revisão do Claude: ${blockers > 0 ? '🔴 ajustar antes' : '🟢 pode mergear'}`,
    '',
    plain(result.resumo),
    '',
    ...findings.map((f) => `- ${icon(f)}: ${plain(f.titulo)} (\`${f.arquivo}:${f.linha}\`)`),
    '',
    `<sub>Commit ${sha.slice(0, 7)}. O rótulo \`${LABEL_REVIEW}\` pede outra revisão; ` +
      `\`${LABEL_WAIVE}\` libera o merge sem ela (só o Yuiti usa).</sub>`,
  ].join('\n');
}
