// CHANGELOG.md: uma seção "## X.Y.Z" por versão, com uma linha "- ..." por mudança,
// escrita para quem usa o app (RNF-10). O app lê o mesmo arquivo (src/domain/changelog.ts).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

export const CHANGELOG = 'CHANGELOG.md';

/** Tamanho máximo de uma linha: o registro é para ler de relance. */
export const MAX_ITEM_LENGTH = 80;

/** Separa o texto antes da primeira versão e as seções de cada versão. */
export function parseChangelog(text) {
  const lines = (text ?? '').split('\n');
  const intro = [];
  const sections = [];
  for (const line of lines) {
    const heading = /^## (\d+\.\d+\.\d+)\s*$/.exec(line);
    if (heading) {
      sections.push({ version: heading[1], items: [] });
    } else if (sections.length === 0) {
      intro.push(line);
    } else {
      const item = /^- (.+)$/.exec(line);
      if (item) sections.at(-1).items.push(item[1].trim());
    }
  }
  return { intro: intro.join('\n').trim(), sections };
}

export function formatChangelog({ intro, sections }) {
  const parts = [intro];
  for (const { version, items } of sections) {
    parts.push(`## ${version}\n\n${items.map((item) => `- ${item}`).join('\n')}`);
  }
  return `${parts.join('\n\n')}\n`;
}

export function readChangelog() {
  return parseChangelog(existsSync(CHANGELOG) ? readFileSync(CHANGELOG, 'utf8') : '');
}

/** CHANGELOG.md de uma ref do git, ou null se ela ainda não tinha o arquivo. */
export function changelogAt(ref) {
  try {
    const text = execFileSync('git', ['show', `${ref}:${CHANGELOG}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return parseChangelog(text);
  } catch {
    return null;
  }
}

/** Problemas nas linhas de uma seção (vazia, longa demais). */
export function itemProblems(section) {
  if (section.items.length === 0) return [`a seção ${section.version} não tem nenhuma linha`];
  return section.items
    .filter((item) => item.length > MAX_ITEM_LENGTH)
    .map(
      (item) => `a linha "${item}" tem ${item.length} caracteres; o máximo é ${MAX_ITEM_LENGTH}`,
    );
}
