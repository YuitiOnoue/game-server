// Regras da revisão obrigatória dos PRs (README, seção "Revisão do Claude").
import { RELEASE_BRANCH } from './changes.mjs';

export const LABEL_REVIEW = 'revisar';
export const LABEL_WAIVE = 'revisao-dispensada';
export const INLINE_MARK = '<!-- revisao-do-claude:linha -->';
const STATE = /^<!-- revisao-do-claude (\{[^\n]*\}) -->/;

/** Mesma regra da CI: só .md, fora o CHANGELOG.md, que aparece no app. */
export function isDocsOnly(files) {
  return files.length > 0 && files.every((f) => f.endsWith('.md') && f !== 'CHANGELOG.md');
}

export function parseState(body) {
  const match = STATE.exec(body ?? '');
  if (!match) return null;
  try {
    const state = JSON.parse(match[1]);
    return Number.isInteger(state.blockers) ? state : null;
  } catch {
    return null;
  }
}

/**
 * Decide o que fazer com o PR. `mode`: 'pass' (não precisa de revisão), 'reuse' (o PR já
 * foi revisado), 'review' (chamar o Claude) ou 'blocked' (precisa de revisão, mas não dá).
 */
export function planReview({ pr, files, state, hasToken }) {
  const labels = pr.labels.map((label) => label.name);
  const sameRepo = pr.head.repo?.full_name === pr.base.repo.full_name;
  if (sameRepo && pr.head.ref === RELEASE_BRANCH) {
    return { mode: 'pass', reason: 'PR de release: só junta o que já foi revisado.' };
  }
  if (labels.includes(LABEL_WAIVE)) {
    return { mode: 'pass', reason: `Revisão dispensada pelo rótulo "${LABEL_WAIVE}".` };
  }
  if (isDocsOnly(files)) return { mode: 'pass', reason: 'PR só de documentação.' };
  // Uma revisão por PR, para poupar o limite da assinatura: commit novo não pede outra.
  if (state && !labels.includes(LABEL_REVIEW)) {
    return {
      mode: 'reuse',
      blockers: state.blockers,
      reason: 'O PR já foi revisado: vale o último veredito.',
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
  return { mode: 'review', reason: 'O Claude vai revisar.' };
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
export function summaryBody({ result, sha }) {
  const blockers = countBlockers(result.achados);
  const findings = [...result.achados].sort((a, b) => a.gravidade.localeCompare(b.gravidade));
  return [
    `<!-- revisao-do-claude ${JSON.stringify({ blockers })} -->`,
    `## Revisão do Claude: ${blockers > 0 ? '🔴 ajustar antes' : '🟢 pode mergear'}`,
    '',
    plain(result.resumo),
    '',
    ...findings.map((f) => `- ${icon(f)}: ${plain(f.titulo)} (\`${f.arquivo}:${f.linha}\`)`),
    '',
    `<sub>Revisão do commit ${sha.slice(0, 7)}. Commit novo só é revisado com o rótulo \`${LABEL_REVIEW}\`. ` +
      `O rótulo \`${LABEL_WAIVE}\` libera o merge sem revisão (só o Yuiti usa).</sub>`,
  ].join('\n');
}
