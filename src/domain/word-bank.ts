import type { Random } from './random';

/** Cada jogo tem seu próprio banco de palavras dentro da sessão. */
export type WordBankScope<Game extends string = string> = {
  game: Game;
  sessionId: number;
};

/** Sorteia entre as palavras ainda disponíveis no banco indicado. */
export function pickBankWord<Game extends string, Word>(
  bank: WordBankScope<Game>,
  available: (bank: WordBankScope<Game>) => readonly Word[],
  random: Random,
): Word | null {
  const words = available(bank);
  if (words.length === 0) return null;
  return words[Math.min(words.length - 1, Math.floor(random() * words.length))];
}
