/**
 * Dados e moeda (docs/requisitos/funcionalidades/dados-e-sorteios.md, RF-06 · Fase 1).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */
import type { Random } from './random';
import { nameKey, normalizeName } from './session';

/** Quantidade máxima de cada tipo de dado numa jogada. */
export const MAX_DICE_PER_TYPE = 20;
export const MIN_CUSTOM_FACES = 2;
export const MAX_CUSTOM_FACES = 50;
export const MAX_DIE_NAME_LENGTH = 20;
export const MAX_FACE_LENGTH = 20;

/**
 * Um tipo de dado que pode ser jogado. A chave identifica o tipo na seleção:
 * `d6`, `coin` ou `custom:<id>` para dados personalizados.
 */
export type DieType = {
  key: string;
  label: string;
  faces: string[];
  playerIds?: readonly number[];
  /** A moeda nunca entra na soma, mesmo que alguém mude o texto das faces. */
  summable: boolean;
  /** Dado "Número" (RF-06.13): sorteia um inteiro do intervalo em vez de uma face. */
  range?: NumberRange;
};

const standardDie = (sides: number): DieType => ({
  key: `d${sides}`,
  label: `d${sides}`,
  faces: Array.from({ length: sides }, (_, i) => String(i + 1)),
  summable: true,
});

export const COIN: DieType = {
  key: 'coin',
  label: 'Moeda',
  faces: ['Cara', 'Coroa'],
  summable: false,
};

/** Moeda e dados padrão, na ordem em que aparecem na tela (RF-06.2, RF-06.7). */
export const STANDARD_DICE: readonly DieType[] = [
  COIN,
  standardDie(4),
  standardDie(6),
  standardDie(8),
  standardDie(10),
  standardDie(12),
  standardDie(20),
  standardDie(100),
];

/** Intervalo do dado "Número", com os dois extremos incluídos (RF-06.13). */
export type NumberRange = { min: number; max: number };

export const NUMBER_DIE_KEY = 'number';
export const NUMBER_DIE_LABEL = 'Número';
export const DEFAULT_NUMBER_RANGE: NumberRange = { min: 1, max: 100 };
/** Maior valor absoluto aceito em "De" e "Até". */
export const MAX_NUMBER_ABS = 999_999;

/** Converte o texto digitado em um extremo válido do intervalo; nulo se inválido. */
export function parseRangeBound(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Math.abs(n) <= MAX_NUMBER_ABS ? n : null;
}

/** "De" maior que "Até" é aceito: os extremos são trocados. */
export function normalizeRange(range: NumberRange): NumberRange {
  return { min: Math.min(range.min, range.max), max: Math.max(range.min, range.max) };
}

export function numberDieType(range: NumberRange = DEFAULT_NUMBER_RANGE): DieType {
  return {
    key: NUMBER_DIE_KEY,
    label: NUMBER_DIE_LABEL,
    faces: [],
    summable: true,
    range: normalizeRange(range),
  };
}

export const LETTERS: readonly string[] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Dado "Letra" (RF-06.14): A a Z, sem Ç, fora da soma. */
export const LETTER_DIE: DieType = {
  key: 'letter',
  label: 'Letra',
  faces: [...LETTERS],
  summable: false,
};

export type CustomDie = { id: number; name: string; faces: string[] };

export const customDieKey = (id: number) => `custom:${id}`;

export function customDieType(die: CustomDie): DieType {
  return { key: customDieKey(die.id), label: die.name, faces: die.faces, summable: true };
}

export const PLAYERS_DIE_KEY = 'players';
export const PLAYERS_DIE_LABEL = 'Jogadores';

/**
 * Dado cujas faces são os jogadores atuais da sessão, na ordem da sessão. Serve para
 * sortear um jogador. Acompanha a lista de jogadores e não entra na soma. Só existe
 * com pelo menos 2 jogadores; com menos, não há o que sortear.
 */
export function playersDieType(
  playerNames: readonly string[],
  playerIds?: readonly number[],
): DieType | null {
  if (playerNames.length < MIN_CUSTOM_FACES) return null;
  return {
    key: PLAYERS_DIE_KEY,
    label: PLAYERS_DIE_LABEL,
    faces: [...playerNames],
    ...(playerIds && { playerIds }),
    summable: false,
  };
}

/**
 * Todos os tipos disponíveis na sessão: o dado de jogadores primeiro (quando existe),
 * depois moeda e dados padrão, "Número", "Letra" e por fim os personalizados (RF-06.9).
 */
export function availableDice(
  custom: readonly CustomDie[],
  playerNames: readonly string[] = [],
  range: NumberRange = DEFAULT_NUMBER_RANGE,
  playerIds?: readonly number[],
): DieType[] {
  const players = playersDieType(playerNames, playerIds);
  return [
    ...(players ? [players] : []),
    ...STANDARD_DICE,
    numberDieType(range),
    LETTER_DIE,
    ...custom.map(customDieType),
  ];
}

/** Quantidade escolhida de cada tipo, pela chave. Tipos com 0 podem ser omitidos. */
export type DiceSelection = Record<string, number>;

/** Mantém só tipos existentes e quantidades válidas (ex.: após excluir um dado personalizado). */
export function sanitizeSelection(
  selection: DiceSelection,
  dice: readonly DieType[],
): DiceSelection {
  const valid = new Set(dice.map((d) => d.key));
  const result: DiceSelection = {};
  for (const [key, count] of Object.entries(selection)) {
    if (!valid.has(key) || !Number.isFinite(count)) continue;
    const clamped = Math.min(MAX_DICE_PER_TYPE, Math.max(0, Math.floor(count)));
    if (clamped > 0) result[key] = clamped;
  }
  return result;
}

export function selectedDiceCount(selection: DiceSelection): number {
  return Object.values(selection).reduce((sum, count) => sum + count, 0);
}

/** Resumo da seleção, ex.: "1×Moeda + 2×d6 + 1×d20". */
export function describeSelection(selection: DiceSelection, dice: readonly DieType[]): string {
  return dice
    .filter((d) => (selection[d.key] ?? 0) > 0)
    .map((d) => `${selection[d.key]}×${d.label}`)
    .join(' + ');
}

/** Valores sorteados de um tipo de dado. */
export type RollGroup = {
  label: string;
  values: string[];
  summable: boolean;
  playerIds?: number[];
};

/** RF-01.15: em jogadas antigas, o rótulo indica a origem, mas não identifica a pessoa. */
export function isPlayerRoll(group: RollGroup): boolean {
  return (
    !!group.playerIds ||
    (!group.summable &&
      (group.label === PLAYERS_DIE_LABEL ||
        group.label === `${WHEEL_LABEL_PREFIX}${PLAYERS_DIE_LABEL})`))
  );
}

/** Origem de uma jogada no histórico (RF-06.11): tela de dados ou roleta. */
export type RollKind = 'dice' | 'wheel';

/** Prefixo do rótulo que a roleta grava no histórico, ex.: "Roleta (Letras)". */
export const WHEEL_LABEL_PREFIX = 'Roleta (';

/**
 * Origem de uma jogada gravada antes da coluna `kind` (cópias de segurança antigas). O giro
 * da roleta é um grupo só, não somável, com um valor e rótulo "Roleta (…)". A mesma regra
 * está na migração 0025, para as linhas que já estavam no banco.
 */
export function inferRollKind(groups: RollGroup[]): RollKind {
  const [only] = groups;
  return groups.length === 1 &&
    !only.summable &&
    only.values.length === 1 &&
    only.label.startsWith(WHEEL_LABEL_PREFIX)
    ? 'wheel'
    : 'dice';
}

export type RollResult = {
  groups: RollGroup[];
  /** Soma das faces numéricas; nulo quando nenhuma face sorteada é numérica (RF-06.10). */
  total: number | null;
};

/** Face numérica: inteiro, opcionalmente negativo (ex.: "3", "-1", "+2"). */
export function numericFace(face: string): number | null {
  const trimmed = face.trim();
  return /^[+-]?\d+$/.test(trimmed) ? Number(trimmed) : null;
}

export function sumGroups(groups: readonly RollGroup[]): number | null {
  let total: number | null = null;
  for (const group of groups) {
    if (!group.summable) continue;
    for (const value of group.values) {
      const n = numericFace(value);
      if (n !== null) total = (total ?? 0) + n;
    }
  }
  return total;
}

/** Resumo de um tipo de dado com mais de um valor sorteado (RF-06.10). */
export type GroupSummary = {
  /** Soma das faces numéricas do tipo; nula quando o tipo não soma ou não há face numérica. */
  sum: number | null;
  /** Quantas vezes saiu cada face, para moeda e faces de texto (ex.: Cara 2 · Coroa 1). */
  counts: { face: string; count: number }[] | null;
  /** Maior e menor valor numérico, para destacar; nulos quando todos são iguais. */
  highest: number | null;
  lowest: number | null;
};

/**
 * Resume um tipo de dado da jogada. Só faz sentido com mais de um valor: com um só,
 * não há soma parcial, contagem nem maior e menor (RF-06.10).
 */
export function summarizeGroup(group: RollGroup): GroupSummary | null {
  if (group.values.length < 2) return null;
  const numbers = group.summable
    ? group.values.map(numericFace).filter((n): n is number => n !== null)
    : [];
  if (numbers.length === 0) {
    const counts = new Map<string, number>();
    for (const value of group.values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return {
      sum: null,
      counts: [...counts]
        .map(([face, count]) => ({ face, count }))
        .sort((a, b) => b.count - a.count),
      highest: null,
      lowest: null,
    };
  }
  const highest = Math.max(...numbers);
  const lowest = Math.min(...numbers);
  const distinct = highest !== lowest;
  return {
    sum: numbers.reduce((total, n) => total + n, 0),
    counts: null,
    highest: distinct ? highest : null,
    lowest: distinct ? lowest : null,
  };
}

/** Rola tudo o que foi selecionado de uma vez (RF-06.9). */
export function rollDice(
  selection: DiceSelection,
  dice: readonly DieType[],
  random: Random = Math.random,
): RollResult {
  const groups: RollGroup[] = [];
  for (const die of dice) {
    const count = Math.min(MAX_DICE_PER_TYPE, selection[die.key] ?? 0);
    if (count <= 0) continue;
    const { range } = die;
    if (range) {
      const size = range.max - range.min + 1;
      const values = Array.from({ length: count }, () =>
        String(range.min + Math.min(size - 1, Math.floor(random() * size))),
      );
      groups.push({ label: die.label, values, summable: die.summable });
    } else {
      if (die.faces.length === 0) continue;
      const indexes = Array.from({ length: count }, () => Math.floor(random() * die.faces.length));
      const playerIds = die.playerIds;
      groups.push({
        label: die.label,
        values: indexes.map((index) => die.faces[index]),
        summable: die.summable,
        ...(playerIds && { playerIds: indexes.map((index) => playerIds[index]) }),
      });
    }
  }
  return { groups, total: sumGroups(groups) };
}

/** Resultado em uma linha, ex.: "Moeda: Cara · d6: 3, 5 · d20: 14" (RF-06.10). */
export function formatRoll(groups: readonly RollGroup[]): string {
  return groups.map((g) => `${g.label}: ${g.values.join(', ')}`).join(' · ');
}

export type CustomDieError =
  | 'nameEmpty'
  | 'nameTooLong'
  | 'nameDuplicate'
  | 'tooFewFaces'
  | 'tooManyFaces'
  | 'faceEmpty'
  | 'faceTooLong';

export const customDieErrorMessage: Record<CustomDieError, string> = {
  nameEmpty: 'Dê um nome ao dado.',
  nameTooLong: `O nome pode ter até ${MAX_DIE_NAME_LENGTH} caracteres.`,
  nameDuplicate: 'Já existe um dado com esse nome.',
  tooFewFaces: `O dado precisa de pelo menos ${MIN_CUSTOM_FACES} faces.`,
  tooManyFaces: `O dado pode ter até ${MAX_CUSTOM_FACES} faces.`,
  faceEmpty: 'Preencha o valor de todas as faces.',
  faceTooLong: `Cada face pode ter até ${MAX_FACE_LENGTH} caracteres.`,
};

/**
 * Valida um dado personalizado (RF-06.12). O nome não pode repetir o de outro dado
 * da sessão nem o de um dado padrão (ignorando maiúsculas e acentos).
 */
export function validateCustomDie(
  input: { name: string; faces: readonly string[] },
  otherNames: readonly string[],
): CustomDieError | null {
  const name = normalizeName(input.name);
  if (name.length === 0) return 'nameEmpty';
  if (name.length > MAX_DIE_NAME_LENGTH) return 'nameTooLong';
  const reserved = [
    ...STANDARD_DICE.map((d) => d.label),
    PLAYERS_DIE_LABEL,
    NUMBER_DIE_LABEL,
    LETTER_DIE.label,
    ...otherNames,
  ].map(nameKey);
  if (reserved.includes(nameKey(name))) return 'nameDuplicate';
  if (input.faces.length < MIN_CUSTOM_FACES) return 'tooFewFaces';
  if (input.faces.length > MAX_CUSTOM_FACES) return 'tooManyFaces';
  const faces = input.faces.map(normalizeName);
  if (faces.some((f) => f.length === 0)) return 'faceEmpty';
  if (faces.some((f) => f.length > MAX_FACE_LENGTH)) return 'faceTooLong';
  return null;
}

/** Nome e faces como serão salvos (espaços extras removidos). */
export function normalizeCustomDie(input: { name: string; faces: readonly string[] }) {
  return { name: normalizeName(input.name), faces: input.faces.map(normalizeName) };
}

/** Ajusta a lista de faces para a nova quantidade, preservando as já escritas. */
export function resizeFaces(faces: readonly string[], count: number): string[] {
  return Array.from({ length: count }, (_, i) => faces[i] ?? '');
}
