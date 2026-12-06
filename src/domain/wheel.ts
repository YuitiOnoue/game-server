/**
 * Roleta (RF-06.3) com ou sem reposição (RF-06.4). Regras puras: opções, giro,
 * ângulo final da animação e validação das listas salvas na sessão.
 */
import { LETTERS } from './dice';
import type { Random } from './random';
import { nameKey, normalizeName } from './session';

export const MIN_WHEEL_OPTIONS = 2;
export const MAX_WHEEL_OPTIONS = 30;
export const MAX_WHEEL_NAME_LENGTH = 20;
export const MAX_WHEEL_OPTION_LENGTH = 20;
/** Voltas completas antes de parar, na animação do giro. */
export const SPIN_TURNS = 4;

/**
 * Origem das opções: os jogadores atuais da sessão, as letras de A a Z (RF-06.14)
 * ou uma lista salva.
 */
export type WheelSource = 'players' | 'letters' | `list:${number}`;

export const LETTERS_SOURCE_LABEL = 'Letras';
export const WHEEL_LETTERS: readonly string[] = LETTERS;

export const listSource = (id: number): WheelSource => `list:${id}`;

export function sourceListId(source: WheelSource): number | null {
  return source.startsWith('list:') ? Number(source.slice('list:'.length)) : null;
}

/** RF-06.4: sem reposição, as opções sorteadas saem da roleta até reiniciar. */
export function availableOptions(options: readonly string[], removed: readonly string[]): string[] {
  const out = new Set(removed);
  return options.filter((option) => !out.has(option));
}

/** Sorteia o índice de uma das opções. */
export function spinIndex(count: number, random: Random): number {
  return Math.min(count - 1, Math.floor(random() * count));
}

/**
 * Ângulo final do disco (graus, sentido horário) para a opção `index` parar sob o
 * ponteiro no topo, a partir do ângulo atual, com algumas voltas completas.
 * A opção i ocupa de i·360/n até (i+1)·360/n, a partir do topo.
 */
export function targetRotation(current: number, index: number, count: number): number {
  const center = (index + 0.5) * (360 / count);
  const wanted = (((-center - current) % 360) + 360) % 360;
  return current + SPIN_TURNS * 360 + wanted;
}

export type WheelListError =
  | 'nameEmpty'
  | 'nameTooLong'
  | 'nameDuplicate'
  | 'tooFewOptions'
  | 'tooManyOptions'
  | 'optionEmpty'
  | 'optionTooLong'
  | 'optionDuplicate';

export const wheelListErrorMessage: Record<WheelListError, string> = {
  nameEmpty: 'Dê um nome à lista.',
  nameTooLong: `O nome pode ter até ${MAX_WHEEL_NAME_LENGTH} caracteres.`,
  nameDuplicate: 'Já existe uma lista com esse nome.',
  tooFewOptions: `A roleta precisa de pelo menos ${MIN_WHEEL_OPTIONS} opções.`,
  tooManyOptions: `A roleta pode ter até ${MAX_WHEEL_OPTIONS} opções.`,
  optionEmpty: 'Preencha todas as opções.',
  optionTooLong: `Cada opção pode ter até ${MAX_WHEEL_OPTION_LENGTH} caracteres.`,
  optionDuplicate: 'As opções não podem se repetir.',
};

/** Valida uma lista da roleta. Os nomes "Jogadores" e "Letras" são reservados. */
export function validateWheelList(
  input: { name: string; options: readonly string[] },
  otherNames: readonly string[],
): WheelListError | null {
  const name = normalizeName(input.name);
  if (name.length === 0) return 'nameEmpty';
  if (name.length > MAX_WHEEL_NAME_LENGTH) return 'nameTooLong';
  if (['Jogadores', LETTERS_SOURCE_LABEL, ...otherNames].map(nameKey).includes(nameKey(name)))
    return 'nameDuplicate';
  const options = input.options.map(normalizeName);
  if (options.length < MIN_WHEEL_OPTIONS) return 'tooFewOptions';
  if (options.length > MAX_WHEEL_OPTIONS) return 'tooManyOptions';
  if (options.some((o) => o.length === 0)) return 'optionEmpty';
  if (options.some((o) => o.length > MAX_WHEEL_OPTION_LENGTH)) return 'optionTooLong';
  if (new Set(options.map(nameKey)).size !== options.length) return 'optionDuplicate';
  return null;
}

export function normalizeWheelList(input: { name: string; options: readonly string[] }) {
  return { name: normalizeName(input.name), options: input.options.map(normalizeName) };
}
