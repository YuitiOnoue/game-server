/**
 * Dicionário de palavras (docs/requisitos/funcionalidades/palavras.md, RF-08).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameKey } from './ranking';
import type { Random } from './random';

/** Uma palavra do dicionário (RF-08.1). Só a palavra é obrigatória. */
export type DictionaryEntry = {
  text: string;
  /** `''` = sem categoria. */
  category: string;
  hint: string | null;
  forbidden: string[];
};

export const MAX_WORD_LENGTH = 40;
export const MAX_CATEGORY_LENGTH = 30;
export const MAX_HINT_LENGTH = 60;
export const MAX_FORBIDDEN = 5;
/** Rótulo das palavras sem categoria (RF-08.1). */
export const UNCATEGORIZED_LABEL = 'Sem categoria';
/** Rótulo da escolha "todas as categorias" nos jogos (RF-08.7). */
export const ALL_CATEGORIES_LABEL = 'Todas (aleatório)';

/** Chave para comparar palavras e categorias sem maiúsculas e acentos (RF-08.1). */
export const wordKey = gameKey;

export function categoryLabel(category: string): string {
  return category === '' ? UNCATEGORIZED_LABEL : category;
}

const clean = (value: string, max: number) => value.trim().replace(/\s+/g, ' ').slice(0, max);

/** Ajusta espaços e tamanhos. Devolve `null` se a palavra ficar vazia. */
export function cleanEntry(entry: DictionaryEntry): DictionaryEntry | null {
  const text = clean(entry.text, MAX_WORD_LENGTH);
  if (!text) return null;
  const textKey = wordKey(text);
  const forbidden: string[] = [];
  for (const raw of entry.forbidden) {
    const word = clean(raw, MAX_WORD_LENGTH);
    const key = wordKey(word);
    if (!word || key === textKey || forbidden.some((f) => wordKey(f) === key)) continue;
    if (forbidden.length < MAX_FORBIDDEN) forbidden.push(word);
  }
  const category = clean(entry.category, MAX_CATEGORY_LENGTH);
  const hint = clean(entry.hint ?? '', MAX_HINT_LENGTH);
  return {
    text,
    // "Sem categoria" digitado vira a ausência de categoria.
    category: wordKey(category) === wordKey(UNCATEGORIZED_LABEL) ? '' : category,
    hint: hint || null,
    forbidden,
  };
}

/** Separa as palavras proibidas digitadas com vírgula. */
export function splitForbidden(value: string): string[] {
  return value
    .split(',')
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * RF-08.2: texto colado, uma palavra por linha, no formato
 * `palavra ; dica ; proibida1, proibida2` (dica e proibidas opcionais).
 * Uma linha `# Nome` muda a categoria das linhas seguintes (RF-08.5).
 * Linhas vazias são ignoradas.
 */
export function parseBulkText(text: string, category: string): DictionaryEntry[] {
  const entries: DictionaryEntry[] = [];
  let current = category;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      current = trimmed.slice(1);
      continue;
    }
    const [word = '', hint = '', forbidden = ''] = trimmed.split(';');
    const entry = cleanEntry({
      text: word,
      category: current,
      hint,
      forbidden: splitForbidden(forbidden),
    });
    if (entry) entries.push(entry);
  }
  return entries;
}

/** Chave da palavra dentro da categoria: a mesma palavra pode estar em duas categorias. */
export function entryKey(entry: Pick<DictionaryEntry, 'text' | 'category'>): string {
  return `${wordKey(entry.category)}|${wordKey(entry.text)}`;
}

/**
 * RF-08.2: o que entra de fato ao adicionar. Palavras que já existem na mesma
 * categoria, ou repetidas no próprio texto, ficam de fora. A categoria digitada
 * com outra grafia (maiúsculas, acentos) usa a grafia da que já existe.
 */
export function planAdd(
  existing: readonly Pick<DictionaryEntry, 'text' | 'category'>[],
  incoming: readonly DictionaryEntry[],
): { added: DictionaryEntry[]; duplicates: number } {
  const seen = new Set(existing.map(entryKey));
  const spelling = new Map<string, string>();
  for (const e of existing) {
    const key = wordKey(e.category);
    if (!spelling.has(key)) spelling.set(key, e.category);
  }
  const added: DictionaryEntry[] = [];
  let duplicates = 0;
  for (const entry of incoming) {
    const catKey = wordKey(entry.category);
    const category = spelling.get(catKey) ?? entry.category;
    spelling.set(catKey, category);
    const next = { ...entry, category };
    const key = entryKey(next);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    added.push(next);
  }
  return { added, duplicates };
}

/** Uma linha no formato de RF-08.2, sem os campos vazios do fim. */
export function formatEntryLine(entry: DictionaryEntry): string {
  const parts = [entry.text, entry.hint ?? '', entry.forbidden.join(', ')];
  while (parts.length > 1 && parts[parts.length - 1] === '') parts.pop();
  return parts.join(' ; ');
}

/**
 * RF-08.5: texto para compartilhar, com uma linha `# Categoria` antes de cada
 * categoria. Colado em "Adicionar palavras", recria as mesmas palavras.
 */
export function exportText(entries: readonly DictionaryEntry[]): string {
  const byCategory = new Map<string, DictionaryEntry[]>();
  for (const entry of entries) {
    const list = byCategory.get(entry.category) ?? [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }
  const blocks: string[] = [];
  for (const [category, list] of byCategory) {
    blocks.push([`# ${categoryLabel(category)}`, ...list.map(formatEntryLine)].join('\n'));
  }
  return blocks.join('\n\n');
}

/** Uma categoria e quantas palavras ela tem. */
export type DictionaryCategory = { category: string; count: number };

/** Categorias com quantas palavras cada uma tem, em ordem alfabética, "Sem categoria" no fim. */
export function categoriesOf(
  entries: readonly Pick<DictionaryEntry, 'category'>[],
): DictionaryCategory[] {
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  return [...counts]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => {
      if (a.category === '' || b.category === '') return a.category === '' ? 1 : -1;
      return a.category.localeCompare(b.category, 'pt-BR');
    });
}

/**
 * Categoria escolhida num jogo (RF-08.7), ou `null` ("Todas") se ela foi apagada ou ficou
 * sem palavras que servem para o jogo.
 */
export function availableCategory(
  chosen: string | null,
  categories: readonly DictionaryCategory[],
): string | null {
  return categories.some((c) => c.category === chosen) ? chosen : null;
}

/**
 * RF-08.3: sorteia entre as palavras que ainda não saíram. Se todas já saíram,
 * recomeça com a lista inteira e avisa (`restarted`). `null` se não há palavras.
 */
export function pickWord<T extends { id: number }>(
  candidates: readonly T[],
  drawnIds: ReadonlySet<number>,
  random: Random,
): { word: T; restarted: boolean } | null {
  if (candidates.length === 0) return null;
  const fresh = candidates.filter((c) => !drawnIds.has(c.id));
  const pool = fresh.length > 0 ? fresh : candidates;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return { word: pool[index], restarted: fresh.length === 0 };
}

/** Categoria a partir do rótulo usado nas rotas: "Sem categoria" volta a ser `''`. */
export function categoryFromLabel(label: string | undefined): string {
  if (!label || wordKey(label) === wordKey(UNCATEGORIZED_LABEL)) return '';
  return label;
}

/**
 * RF-08.9: limite do texto de um QR code de categoria, em bytes UTF-8 (cerca de 30
 * palavras com dica e proibidas). O QR code aguenta mais, mas um código muito denso
 * fica difícil de ler pela câmera do celular.
 */
export const MAX_QR_BYTES = 1400;

/** Tamanho do texto em bytes UTF-8 (acentos ocupam 2 bytes no QR code). */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** RF-08.9: o texto cabe num QR code fácil de ler? */
export function fitsInQr(text: string): boolean {
  return utf8Length(text) <= MAX_QR_BYTES;
}

/**
 * RF-08.9: lê o texto de um QR code de categoria (o mesmo do RF-08.5). Devolve as
 * palavras, ou `null` se o texto não for de uma categoria do dicionário: ele precisa
 * começar com uma linha `# Categoria` e ter ao menos uma palavra.
 */
export function parseQrShare(text: string): DictionaryEntry[] | null {
  const first = text.trimStart();
  if (!first.startsWith('#')) return null;
  const entries = parseBulkText(first, '');
  return entries.length > 0 ? entries : null;
}
