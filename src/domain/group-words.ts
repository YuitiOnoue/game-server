import { cleanEntry, MAX_WORD_LENGTH, splitForbidden, wordKey } from './dictionary';

export const DEFAULT_GROUP_WORDS = 3;
export const MAX_GROUP_WORDS = 10;

export function groupWordsPerPlayer(value: unknown): number | undefined {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_GROUP_WORDS
    ? value
    : undefined;
}

/** RF-08.8: valida um conjunto em segredo, sem identificar as palavras já escritas. */
export function prepareGroupWords(
  previous: readonly string[],
  input: readonly string[],
  count: number,
): string[] | null {
  if (!input.length || input.length !== count) return null;
  const words = input.map((text) => text.trim().replace(/\s+/g, ' '));
  if (words.some((text) => !text || text.length > MAX_WORD_LENGTH)) return null;
  const keys = new Set([...previous, ...words].map(wordKey));
  return keys.size === previous.length + words.length ? words : null;
}

export type GroupWord = { text: string; forbidden: string[] };

/**
 * PRO-01.7: como `prepareGroupWords`, com as proibidas de cada palavra separadas por vírgula.
 * `repeated`: palavra igual a outra do grupo; `forbidden`: palavra sem nenhuma proibida válida.
 */
export function prepareForbiddenWords(
  previous: readonly string[],
  input: readonly { text: string; forbidden: string }[],
  count: number,
): { ok: true; words: GroupWord[] } | { ok: false; error: 'repeated' | 'forbidden' } {
  const texts = prepareGroupWords(
    previous,
    input.map((word) => word.text),
    count,
  );
  if (!texts) return { ok: false, error: 'repeated' };
  const words = texts.map((text, i) => ({
    text,
    forbidden:
      cleanEntry({
        text,
        category: '',
        hint: null,
        forbidden: splitForbidden(input[i].forbidden),
      })?.forbidden ?? [],
  }));
  return words.every((word) => word.forbidden.length > 0)
    ? { ok: true, words }
    : { ok: false, error: 'forbidden' };
}
