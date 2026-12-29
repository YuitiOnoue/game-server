/**
 * Ordem e controle de turnos (docs/requisitos/funcionalidades/partida.md, RF-03).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import type { Random } from './random';
import type { PlayerId, Teams } from './teams';

/**
 * Unidade do turno (RF-03.5). 'none' = sem turno (RF-03.8): o app não controla de quem
 * é a vez, só o placar.
 */
export type TurnUnit = 'player' | 'team' | 'teamRotation' | 'none';

/** O app controla de quem é a vez? (RF-03.8) */
export function hasTurns(unit: TurnUnit): boolean {
  return unit !== 'none';
}

/** Regras opcionais, cada uma habilitável (RF-03.3). */
export type TurnRules = { reverse: boolean; skip: boolean; eliminate: boolean };

export const DEFAULT_TURN_RULES: TurnRules = { reverse: false, skip: false, eliminate: false };

export type TurnState = {
  unit: TurnUnit;
  /**
   * Quem joga, na ordem circular (RF-03.2). Ids de jogador quando `unit` é 'player';
   * índices de time nos demais. Eliminados saem desta lista.
   */
  order: number[];
  /** Posição de quem tem a vez em `order`. */
  current: number;
  /** 1 = sentido normal; -1 = invertido (RF-03.3). */
  direction: 1 | -1;
  /** Eliminados, na ordem em que saíram (ids de jogador ou índices de time). */
  eliminated: number[];
  /** Jogadores de cada time, na ordem do rodízio interno. Vazio no modo 'player'. */
  members: Teams;
  /** Rodízio interno: posição do jogador da vez dentro de cada time (RF-03.5). */
  memberIndex: number[];
  /** Quantas vezes a vez já foi passada. Serve para detectar mudança de vez (RF-03.6). */
  turnNumber: number;
};

/** De quem é a vez (RF-03.1). `team` é nulo no modo por jogador. */
export type TurnHolder = { team: number | null; player: PlayerId | null };

export type TurnSetup = {
  unit: TurnUnit;
  players: readonly PlayerId[];
  teams: Teams;
  /** Ordem inicial definida manualmente (RF-03.4). Se omitida, usa a ordem recebida. */
  order?: readonly number[];
};

/** Todos os jogadores da partida, inclusive os eliminados. Vazio no modo 'none'. */
export function turnPlayers({ members, order, eliminated }: TurnState): PlayerId[] {
  return members.length > 0 ? members.flat() : [...order, ...eliminated];
}

const mod = (n: number, m: number) => ((n % m) + m) % m;

export function createTurnState({ unit, players, teams, order }: TurnSetup): TurnState {
  if (unit === 'none') {
    // Sem turno (RF-03.8): ordem vazia, ninguém tem a vez.
    return {
      unit,
      order: [],
      current: 0,
      direction: 1,
      eliminated: [],
      members: [],
      memberIndex: [],
      turnNumber: 0,
    };
  }
  const members = unit === 'player' ? [] : teams.map((team) => [...team]);
  const defaultOrder = unit === 'player' ? [...players] : teams.map((_, i) => i);
  return {
    unit,
    order: order ? [...order] : defaultOrder,
    current: 0,
    direction: 1,
    eliminated: [],
    members,
    memberIndex: members.map(() => 0),
    turnNumber: 0,
  };
}

/** Embaralha a ordem inicial (RF-03.4, ordem via sorteio). */
export function shuffleOrder(state: TurnState, random: Random): TurnState {
  const order = [...state.order];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...state, order, current: 0 };
}

export function currentTurn(state: TurnState): TurnHolder {
  if (state.order.length === 0) return { team: null, player: null };
  return holderAt(state, state.order[state.current]);
}

/**
 * Como a partida mostra a ordem dos turnos (RF-03.9): só quem joga depois
 * (padrão), a ordem inteira ou nada além de quem tem a vez.
 */
export type OrderView = 'next' | 'all' | 'hidden';

export const DEFAULT_ORDER_VIEW: OrderView = 'next';

export const ORDER_VIEWS: readonly OrderView[] = ['next', 'all', 'hidden'];

/** Quem tem a vez numa posição da ordem, no rodízio interno o jogador da vez do time. */
function holderAt(state: TurnState, seat: number): TurnHolder {
  if (state.unit === 'player') return { team: null, player: seat };
  if (state.unit === 'team') return { team: seat, player: null };
  const team = state.members[seat] ?? [];
  const player = team.length > 0 ? team[mod(state.memberIndex[seat] ?? 0, team.length)] : null;
  return { team: seat, player };
}

/**
 * A ordem a partir de quem tem a vez, no sentido atual (RF-03.9): o primeiro é quem
 * joga agora, o segundo é o próximo e assim por diante, cada um uma vez só.
 */
export function upcomingTurns(state: TurnState): TurnHolder[] {
  const n = state.order.length;
  return Array.from({ length: n }, (_, i) =>
    holderAt(state, state.order[mod(state.current + state.direction * i, n)]),
  );
}

/**
 * Quantas vezes a vez passa numa rodada completa (RF-03.10): todos jogam pelo menos
 * uma vez. Por jogador ou por time, cada posição da ordem joga uma vez. No rodízio
 * interno, a rodada só acaba quando o maior time passou por todos os jogadores dele,
 * então os times menores podem repetir alguém. Zero sem turno.
 */
export function roundLength(state: TurnState): number {
  const n = state.order.length;
  if (state.unit !== 'teamRotation') return n;
  const biggest = Math.max(1, ...state.order.map((seat) => state.members[seat]?.length ?? 0));
  return n * biggest;
}

/**
 * Passa a vez `steps` posições no sentido atual (RF-03.2). No rodízio interno,
 * o time que acabou de jogar avança para o próximo jogador dele.
 */
function advance(state: TurnState, steps: number): TurnState {
  if (state.order.length === 0) return state;
  let memberIndex = state.memberIndex;
  if (state.unit === 'teamRotation') {
    const team = state.order[state.current];
    memberIndex = [...memberIndex];
    memberIndex[team] = (memberIndex[team] ?? 0) + 1;
  }
  return {
    ...state,
    memberIndex,
    current: mod(state.current + state.direction * steps, state.order.length),
    turnNumber: state.turnNumber + 1,
  };
}

export function passTurn(state: TurnState): TurnState {
  return advance(state, 1);
}

/**
 * Pular (RF-03.3): quem tem a vez abre mão dela e não joga; a vez vai para o próximo.
 * Na ordem é igual a passar a vez; a diferença fica no registro (desfazer e telas).
 */
export function skipTurn(state: TurnState): TurnState {
  return advance(state, 1);
}

/** Inverter sentido (RF-03.3). Não passa a vez sozinho. */
export function reverseDirection(state: TurnState): TurnState {
  return { ...state, direction: state.direction === 1 ? -1 : 1 };
}

/**
 * Eliminar (RF-03.3) quem tem a vez ou outro participante da ordem. Se for quem tem a vez,
 * a vez vai para o próximo no sentido atual. No rodízio interno, elimina o jogador
 * dentro do time; o time sai da ordem quando fica sem jogadores.
 */
export function eliminate(state: TurnState, seat?: number): TurnState {
  if (state.order.length === 0) return state;
  const target = seat ?? state.order[state.current];
  if (state.unit === 'teamRotation') {
    const holder = currentTurn(state);
    // Sem `seat`, elimina o jogador da vez; com `seat`, interpreta como id de jogador.
    const playerId = seat ?? holder.player;
    if (playerId == null) return state;
    const teamIndex = state.members.findIndex((team) => team.includes(playerId));
    if (teamIndex < 0) return state;
    const wasHolder = playerId === holder.player;
    const next = {
      ...dropMember(state, teamIndex, playerId),
      eliminated: [...state.eliminated, playerId],
    };
    if (next.members[teamIndex].length === 0) return removeSeat(next, teamIndex, wasHolder);
    if (!wasHolder) return next;
    // O turno do eliminado acaba: a vez vai para o próximo time.
    return {
      ...next,
      current: mod(state.current + state.direction, state.order.length),
      turnNumber: state.turnNumber + 1,
    };
  }
  const at = state.order.indexOf(target);
  if (at < 0) return state;
  return removeSeat(
    { ...state, eliminated: [...state.eliminated, target] },
    target,
    at === state.current,
  );
}

/** Tira um participante da ordem ajustando quem tem a vez. */
function removeSeat(state: TurnState, seat: number, wasCurrent: boolean): TurnState {
  const at = state.order.indexOf(seat);
  if (at < 0) return state;
  const order = state.order.filter((s) => s !== seat);
  if (order.length === 0) return { ...state, order, current: 0 };
  let current = state.current;
  if (wasCurrent) {
    // Sentido normal: o próximo já ocupa a posição. Invertido: volta uma.
    current = state.direction === 1 ? mod(at, order.length) : mod(at - 1, order.length);
    return { ...state, order, current, turnNumber: state.turnNumber + 1 };
  }
  if (at < current) current -= 1;
  return { ...state, order, current };
}

/**
 * Jogador saiu da partida (RF-01.7): sai da ordem ou do time sem contar como eliminação.
 * Retorna o estado sem mudanças se ele não estava na partida.
 */
export function removePlayerFromTurns(state: TurnState, playerId: PlayerId): TurnState {
  if (state.unit === 'none') return state;
  if (state.unit === 'player') {
    return removeSeat(state, playerId, state.order[state.current] === playerId);
  }
  const teamIndex = state.members.findIndex((team) => team.includes(playerId));
  if (teamIndex < 0) return state;
  // Suposição: se quem saiu tinha a vez, o próximo do mesmo time assume o turno.
  const next = dropMember(state, teamIndex, playerId);
  if (next.members[teamIndex].length > 0) return next;
  return removeSeat(next, teamIndex, state.order[state.current] === teamIndex);
}

/** Tira um jogador de um time, mantendo o rodízio apontado para o próximo dele. */
function dropMember(state: TurnState, teamIndex: number, playerId: PlayerId): TurnState {
  const old = state.members[teamIndex];
  const members = state.members.map((team, i) =>
    i === teamIndex ? team.filter((id) => id !== playerId) : team,
  );
  const remaining = members[teamIndex].length;
  const pos = mod(state.memberIndex[teamIndex] ?? 0, old.length);
  const removedAt = old.indexOf(playerId);
  const memberIndex = [...state.memberIndex];
  memberIndex[teamIndex] = remaining === 0 ? 0 : removedAt < pos ? pos - 1 : mod(pos, remaining);
  return { ...state, members, memberIndex };
}

/**
 * Jogador chegou no meio da partida (RF-01.7). Entra no fim da ordem (modo por jogador)
 * ou no fim do time indicado. Suposição: quem chega entra por último.
 */
export function addPlayerToTurns(state: TurnState, playerId: PlayerId, team?: number): TurnState {
  if (state.unit === 'none') return state;
  if (state.unit === 'player') {
    if (state.order.includes(playerId)) return state;
    if (!state.order.length) return { ...state, order: [playerId], current: 0 };
    // Insere logo "antes" de quem tem a vez no sentido atual, ou seja, no fim da volta.
    const order = [...state.order];
    if (state.direction === 1) {
      order.splice(state.current, 0, playerId);
      return { ...state, order, current: state.current + 1 };
    }
    order.splice(state.current + 1, 0, playerId);
    return { ...state, order };
  }
  if (team == null || team < 0 || team >= state.members.length) return state;
  if (state.members.some((t) => t.includes(playerId))) return state;
  const members = state.members.map((t, i) => (i === team ? [...t, playerId] : t));
  const order = state.order.includes(team) ? state.order : [...state.order, team];
  return { ...state, members, order };
}
