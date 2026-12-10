// Fragmentos de novidades (README, seção "Versionamento"; RNF-10): cada PR que muda o
// app traz um arquivo novo em .changes/ com o tipo e as linhas para o CHANGELOG.md, em
// vez de mexer na versão e no CHANGELOG.md. Arquivo novo nunca entra em conflito com
// outro PR. O PR de release (scripts/release-pr.mjs) junta os fragmentos numa versão.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MAX_ITEM_LENGTH } from './changelog.mjs';
import { BUMP_BY_TYPE } from './version.mjs';

export const CHANGES_DIR = '.changes';

/** Branch do PR de release, mantido pela Action (scripts/release-pr.mjs). */
export const RELEASE_BRANCH = 'release/proxima';

/** Tipos que sobem a versão e, por isso, precisam de fragmento. */
export const BUMP_TYPES = Object.keys(BUMP_BY_TYPE).filter((type) => BUMP_BY_TYPE[type]);

/** Caminho de um fragmento (".changes/<nome>.md"); o README.md da pasta não conta. */
export function isFragmentPath(path) {
  return /^\.changes\/[^/]+\.md$/.test(path) && path !== `${CHANGES_DIR}/README.md`;
}

/**
 * Lê um fragmento:
 *
 *     tipo: feat
 *
 *     - Roleta com pesos.
 *
 * Devolve { type, items, problems }.
 */
export function parseFragment(text) {
  const problems = [];
  let type = null;
  const items = [];
  for (const raw of (text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const typeLine = /^tipo:\s*(\S+)$/.exec(line);
    const item = /^- (.+)$/.exec(line);
    if (typeLine && type === null) type = typeLine[1];
    else if (item) items.push(item[1].trim());
    else problems.push(`linha fora do modelo: "${line}"`);
  }
  if (!type) problems.push('falta a linha "tipo: feat" (ou fix, perf, refactor)');
  else if (!BUMP_TYPES.includes(type)) {
    problems.push(`o tipo "${type}" não sobe a versão; use ${BUMP_TYPES.join(', ')}`);
  }
  if (items.length === 0) problems.push('falta a linha "- Frase para quem usa o app."');
  for (const item of items) {
    if (item.length > MAX_ITEM_LENGTH) {
      problems.push(
        `a linha "${item}" tem ${item.length} caracteres; o máximo é ${MAX_ITEM_LENGTH}`,
      );
    }
  }
  return { type, items, problems };
}

export function formatFragment(type, items) {
  return `tipo: ${type}\n\n${items.map((item) => `- ${item}`).join('\n')}\n`;
}

/** Fragmentos na pasta .changes/ da árvore de trabalho, em ordem de nome. */
export function readFragments(dir = CHANGES_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => join(dir, name).replaceAll('\\', '/'))
    .filter(isFragmentPath)
    .sort()
    .map((path) => ({ path, ...parseFragment(readFileSync(path, 'utf8')) }));
}

/** Incremento de uma lista de tipos: minor se algum for feat, senão patch, senão nenhum. */
export function bumpOf(types) {
  const bumps = types.map((type) => BUMP_BY_TYPE[type]);
  if (bumps.includes('minor')) return 'minor';
  if (bumps.includes('patch')) return 'patch';
  return null;
}

/** Nome de arquivo a partir do branch: "claude/roleta-pesos" -> "roleta-pesos". */
export function fragmentName(branch) {
  const slug = (branch ?? '')
    .replace(/^(claude|codex)\//, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'mudanca';
}
