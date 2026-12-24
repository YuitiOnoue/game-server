import { MAX_WORD_LENGTH, wordKey } from './dictionary';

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
