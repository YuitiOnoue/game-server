/**
 * Contadores avulsos por jogador ou por time (RF-12), separados do placar da partida.
 * Regras puras: o banco guarda cada tipo com a lista de contadores em JSON.
 */
import { nameKey, normalizeName } from './session';
import { teamName } from './teams';

export const MAX_COUNTER_NAME_LENGTH = 20;
export const MIN_COUNTER_VALUE = -9999;
export const MAX_COUNTER_VALUE = 9999;

/** RF-12.3: de quanto em quanto os botões + e − andam. */
export const COUNTER_STEPS = [1, 5, 10, 25, 50, 100] as const;
export type CounterStep = (typeof COUNTER_STEPS)[number];

/** RF-12.2: o tipo vale para cada jogador ou para cada time do último sorteio. */
export type CounterScope = 'player' | 'team';

/**
 * Um contador do tipo. `label` é o nome no momento da criação; para jogadores, a tela
 * mostra o nome atual (pelo `playerId`) e usa o `label` só se o jogador saiu.
 */
export type CounterEntry = {
  id: string;
  label: string;
  value: number;
  playerId?: number;
  /** Nomes do time no momento da criação (RF-12.2, por time). */
  members?: string[];
  memberIds?: (number | null)[];
};

export type CounterType = {
  id: number;
  name: string;
  scope: CounterScope;
  initialValue: number;
  entries: CounterEntry[];
};

function clampValue(value: number): number {
  return Math.min(MAX_COUNTER_VALUE, Math.max(MIN_COUNTER_VALUE, value));
}

/**
 * RF-12.3 e RF-12.7: um contador para cada jogador ou time existente agora, todos
 * com o valor inicial. Quem chegar depois não ganha contador.
 */
export function createEntries(
  scope: CounterScope,
  initialValue: number,
  players: readonly { id: number; name: string }[],
  teams: readonly (readonly { name: string; playerId?: number }[])[],
): CounterEntry[] {
  const value = clampValue(initialValue);
  if (scope === 'player') {
    return players.map((p) => ({ id: `p${p.id}`, label: p.name, playerId: p.id, value }));
  }
  return teams.map((members, index) => ({
    id: `t${index}`,
    label: teamName(index),
    members: members.map((m) => m.name),
    ...(members.some((m) => m.playerId !== undefined) && {
      memberIds: members.map((m) => m.playerId ?? null),
    }),
    value,
  }));
}

/** RF-12.3 e RF-12.6: soma `delta` a um contador; pode ficar negativo. */
export function adjustEntry(
  entries: readonly CounterEntry[],
  entryId: string,
  delta: number,
): CounterEntry[] {
  return entries.map((e) => (e.id === entryId ? { ...e, value: clampValue(e.value + delta) } : e));
}

/** RF-12.11: troca o valor de um contador pelo digitado. */
export function setEntry(
  entries: readonly CounterEntry[],
  entryId: string,
  value: number,
): CounterEntry[] {
  return entries.map((e) => (e.id === entryId ? { ...e, value: clampValue(value) } : e));
}

/** RF-12.4: ajuste geral do tipo, soma `delta` a todos os contadores dele. */
export function adjustAll(entries: readonly CounterEntry[], delta: number): CounterEntry[] {
  return entries.map((e) => ({ ...e, value: clampValue(e.value + delta) }));
}

/** RF-12.5: volta todos os contadores do tipo ao valor inicial. */
export function resetEntries(
  entries: readonly CounterEntry[],
  initialValue: number,
): CounterEntry[] {
  return entries.map((e) => ({ ...e, value: clampValue(initialValue) }));
}

/** Nome exibido do contador: o nome atual do jogador, se ele ainda está na sessão. */
export function entryLabel(entry: CounterEntry, currentNames: ReadonlyMap<number, string>): string {
  return (entry.playerId !== undefined && currentNames.get(entry.playerId)) || entry.label;
}

export type CounterTypeError =
  'nameEmpty' | 'nameTooLong' | 'nameDuplicate' | 'initialInvalid' | 'noTeams' | 'noPlayers';

export const counterTypeErrorMessage: Record<CounterTypeError, string> = {
  nameEmpty: 'Dê um nome ao contador.',
  nameTooLong: `O nome pode ter até ${MAX_COUNTER_NAME_LENGTH} caracteres.`,
  nameDuplicate: 'Já existe um contador com esse nome.',
  initialInvalid: `O valor inicial precisa ser um número inteiro entre ${MIN_COUNTER_VALUE} e ${MAX_COUNTER_VALUE}.`,
  noTeams: 'Sorteie os times antes de criar um contador por time.',
  noPlayers: 'A sessão não tem jogadores.',
};

export function validateCounterName(
  name: string,
  otherNames: readonly string[],
): CounterTypeError | null {
  const normalized = normalizeName(name);
  if (normalized.length === 0) return 'nameEmpty';
  if (normalized.length > MAX_COUNTER_NAME_LENGTH) return 'nameTooLong';
  if (otherNames.map(nameKey).includes(nameKey(normalized))) return 'nameDuplicate';
  return null;
}

/** Lê o valor inicial digitado. Vazio vale 0; texto que não é inteiro dá null. */
export function parseInitialValue(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return 0;
  if (!/^-?\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= MIN_COUNTER_VALUE && value <= MAX_COUNTER_VALUE ? value : null;
}

/** RF-12.11: lê o valor digitado num contador. Vazio não vale, para não zerar sem querer. */
export function parseCounterValue(text: string): number | null {
  return text.trim() === '' ? null : parseInitialValue(text);
}

/** Validação completa do tipo novo (RF-12.2). */
export function validateNewCounterType(
  input: { name: string; initialText: string; scope: CounterScope },
  otherNames: readonly string[],
  counts: { players: number; teams: number },
): CounterTypeError | null {
  const nameError = validateCounterName(input.name, otherNames);
  if (nameError) return nameError;
  if (parseInitialValue(input.initialText) === null) return 'initialInvalid';
  if (input.scope === 'team' && counts.teams === 0) return 'noTeams';
  if (input.scope === 'player' && counts.players === 0) return 'noPlayers';
  return null;
}
