import { MaxContentWidth, Spacing } from '@/constants/theme';

/** Até aqui os jogadores aparecem em peões, em duas linhas de quatro (RF-01.13). */
const MAX_PAWNS = 8;
export const PAWN_COLUMN_MAX_WIDTH = 120;
/** Tamanhos da letra do nome, do normal ao menor que ainda dá para ler na mesa. */
const NAME_SIZES = [16, 15, 14, 13];
const NAME_LINES = 2;

/** Largura das letras da Fredoka média, em proporção ao tamanho da letra e arredondada para cima. */
const LETTER_WIDTHS: readonly (readonly [string, number])[] = [
  ['iIj', 0.24],
  [" l.,'’", 0.3],
  ['ftr1-', 0.42],
  ['skcxzehyvuJ7S', 0.55],
  ['gnopqLabdZ0234569K8', 0.59],
  ['PEFRBYCT', 0.66],
  ['HDNXUAGOV', 0.73],
  ['wmMQ', 0.82],
  ['W', 0.96],
];
const widthByLetter = new Map(
  LETTER_WIDTHS.flatMap(([letters, width]) => [...letters].map((letter) => [letter, width])),
);
/** Letra fora da tabela, como emoji, sai na letra do sistema: conta como larga. */
const OTHER_WIDTH = 1.25;

const textWidth = (text: string) =>
  [...text.normalize('NFD').replace(/\p{M}/gu, '')].reduce(
    (total, letter) => total + (widthByLetter.get(letter) ?? OTHER_WIDTH),
    0,
  );

/** O nome cabe em duas linhas, sem partir palavra? `width` é proporcional ao tamanho da letra. */
function fits(name: string, width: number): boolean {
  let lines = 1;
  let line = '';
  for (const word of name.trim().split(/\s+/)) {
    if (textWidth(word) > width) return false;
    const joined = line ? `${line} ${word}` : word;
    if (textWidth(joined) <= width) {
      line = joined;
    } else {
      lines += 1;
      line = word;
    }
  }
  return lines <= NAME_LINES;
}

/**
 * Tamanho da letra de cada nome embaixo do peão: diminui só no nome que não cabe. Devolve `null`
 * quando algum não cabe nem na menor letra, ou há jogadores demais: a tela usa a lista compacta.
 */
export function pawnNameSizes(
  names: readonly string[],
  windowWidth: number,
  fontScale: number,
): number[] | null {
  if (names.length > MAX_PAWNS) return null;
  const content = Math.min(windowWidth, MaxContentWidth) - 2 * Spacing.four;
  const width = Math.min(content / 4, PAWN_COLUMN_MAX_WIDTH) - 2 * Spacing.half;
  const sizes: number[] = [];
  for (const name of names) {
    const size = NAME_SIZES.find((s) => fits(name, width / (s * fontScale)));
    if (size === undefined) return null;
    sizes.push(size);
  }
  return sizes;
}
