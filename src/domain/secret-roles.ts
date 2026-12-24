/**
 * Funções secretas (RF-07, docs/requisitos/funcionalidades/funcoes-secretas.md): o grupo diz
 * quantos jogadores recebem cada função, e o app sorteia. Quem sobra recebe a função do resto.
 */
import { shuffle, type Random } from './random';
import { nameKey, normalizeName } from './session';

export const MIN_ROLES_PLAYERS = 2;
export const MAX_ROLE_NAME_LENGTH = 30;
export const MAX_ROLES = 20;

export type RoleCount = { name: string; count: number };

/** RF-07.1: `rest` é a função de quem não recebeu nenhuma das outras (ex.: "Aldeão"). */
export type RolesConfig = { roles: RoleCount[]; rest: string };

export type RolePlayer = { id: number; name: string; role: string };

export type RolesState = {
  config: RolesConfig;
  /** Funções sorteadas, na ordem da sessão. Vazio = só a configuração, sem distribuição. */
  players: RolePlayer[];
  /** Quantos jogadores, na ordem, já viram a própria função (RF-07.3). */
  seen: number;
  /** RF-07.6: as funções já foram mostradas para todos. */
  revealed: boolean;
};

export const EMPTY_ROLES_CONFIG: RolesConfig = { roles: [{ name: '', count: 1 }], rest: '' };

/** Quantos jogadores ficam com a função do resto; negativo se há funções demais. */
export function restCount({ roles }: RolesConfig, playerCount: number): number {
  return playerCount - roles.reduce((total, role) => total + role.count, 0);
}

export type RolesConfigError =
  'emptyRole' | 'duplicateRole' | 'tooManyRoles' | 'missingRest' | 'fewPlayers';

export const rolesErrorMessage: Record<RolesConfigError, string> = {
  emptyRole: 'Dê um nome para cada função.',
  duplicateRole: 'Há duas funções com o mesmo nome.',
  tooManyRoles: 'Há mais funções que jogadores.',
  missingRest: 'Diga a função do resto dos jogadores.',
  fewPlayers: `As funções secretas precisam de pelo menos ${MIN_ROLES_PLAYERS} jogadores.`,
};

/** Nomes sem espaços sobrando, para salvar e distribuir. */
export function cleanRolesConfig({ roles, rest }: RolesConfig): RolesConfig {
  return {
    roles: roles.map(({ name, count }) => ({ name: normalizeName(name), count })),
    rest: normalizeName(rest),
  };
}

/** Nomes das funções. Vale para salvar a lista, que não depende de quantos jogam (RF-07.4). */
export function validateRoleNames(config: RolesConfig): RolesConfigError | null {
  const { roles, rest } = cleanRolesConfig(config);
  if (roles.length === 0 || roles.some(({ name }) => name === '')) return 'emptyRole';
  const keys = [...roles.map(({ name }) => name), ...(rest ? [rest] : [])].map(nameKey);
  return new Set(keys).size === keys.length ? null : 'duplicateRole';
}

/** RF-07.1: a configuração serve para esta quantidade de jogadores? */
export function validateRoles(config: RolesConfig, playerCount: number): RolesConfigError | null {
  if (playerCount < MIN_ROLES_PLAYERS) return 'fewPlayers';
  const names = validateRoleNames(config);
  if (names) return names;
  const left = restCount(config, playerCount);
  if (left < 0) return 'tooManyRoles';
  return left > 0 && normalizeName(config.rest) === '' ? 'missingRest' : null;
}

/** RF-07.2: sorteia uma função por jogador. A configuração já foi validada. */
export function dealRoles(
  config: RolesConfig,
  players: readonly { id: number; name: string }[],
  random: Random,
): RolesState {
  const clean = cleanRolesConfig(config);
  const pool = clean.roles.flatMap(({ name, count }) => Array<string>(count).fill(name));
  while (pool.length < players.length) pool.push(clean.rest);
  const drawn = shuffle(pool, random);
  return {
    config: clean,
    players: players.map(({ id, name }, i) => ({ id, name, role: drawn[i] })),
    seen: 0,
    revealed: false,
  };
}

export function rolesDealt(state: RolesState | null | undefined): boolean {
  return !!state && state.players.length > 0;
}

/** RF-07.3: de quem é a vez de ver a função; `null` quando todos já viram. */
export function nextToSee(state: RolesState): RolePlayer | null {
  return state.players[state.seen] ?? null;
}

/** O jogador viu e escondeu. Só vale para quem está na vez, então um toque repetido não conta. */
export function markSeen(state: RolesState, playerId: number): RolesState {
  return nextToSee(state)?.id === playerId ? { ...state, seen: state.seen + 1 } : state;
}

/** RF-07.6: mostra as funções de todos, só depois que cada um viu a sua. */
export function revealRoles(state: RolesState): RolesState {
  if (!rolesDealt(state) || state.revealed || nextToSee(state)) return state;
  return { ...state, revealed: true };
}

/** RF-07.7: tira a distribuição e guarda a configuração para a próxima. */
export function clearRoles(state: RolesState): RolesState {
  return { ...state, players: [], seen: 0, revealed: false };
}
