/**
 * Partida: junta turnos (RF-03), placar (RF-05) e desfazer (RF-11).
 * TypeScript puro: sem dependência de React Native ou do banco.
 *
 * Toda mudança passa por `applyAction`, que devolve um estado novo e guarda o anterior
 * como único nível de desfazer (RF-11.2). O estado inteiro é serializável em JSON,
 * para ser salvo continuamente e retomado (RF-01.6).
 */

import {
  createTable,
  joinTable,
  stepCounter,
  settleTable,
  tableWinners,
  validTable,
  type TableConfig,
  type ComponentState,
  type Values,
} from './table';
import type { ForbiddenGame } from './palavra-proibida';
import type { UtilityShortcut } from './preset';
import type { Random } from './random';
import type { MatchTimer } from './timer';
import {
  addCompetitor,
  addPoints,
  closeRound,
  createScoreSheet,
  detectVictory,
  leaders,
  playerKey,
  freezeCompetitor,
  setRoundPoints,
  teamKey,
  unfreezeCompetitor,
  type ScoreKey,
  type ScoreSheet,
  type ScoringConfig,
  type WinCondition,
} from './scoring';
import { teamName, type PlayerId, type Teams } from './teams';
import {
  addPlayerToTurns,
  createTurnState,
  currentTurn,
  eliminate,
  hasTurns,
  passTurn,
  removePlayerFromTurns,
  roundLength,
  reverseDirection,
  shuffleOrder,
  skipTurn,
  type OrderView,
  type TurnHolder,
  type TurnRules,
  type TurnState,
  type TurnUnit,
} from './turns';
import type { StopGame } from './stop';
import type { Top5Game } from './meu-top-5';

export type MatchConfig = {
  table?: TableConfig;
  turnUnit: TurnUnit;
  rules: TurnRules;
  scoring: ScoringConfig;
  /** Timer por turno (RF-04.1, RF-04.6). Ausente = sem timer. */
  timer?: MatchTimer;
  /** Atalhos de utilitários na tela da partida (RF-10.1). */
  shortcuts?: UtilityShortcut[];
  /** Atalho Palavras com origem do grupo (RF-08.8): quantidade por pessoa. */
  groupWords?: number;
  /** Como mostrar a ordem dos turnos (RF-03.9). Ausente = só o próximo. */
  orderView?: OrderView;
  /**
   * Pontos por acerto ao passar a vez (RF-05.12): o app pergunta se quem tinha a vez
   * acertou e soma os pontos. Ausente = não pergunta.
   */
  hitPoints?: number;
  /** Na última vez da rodada, oferecer fechar a rodada ao passar a vez (RF-03.10). */
  offerCloseRound?: boolean;
  /** Ajustes em lote antes de fechar a rodada (RF-05.13). Ausente = desligado. */
  adjustOnClose?: boolean;
};

export type MatchResult = {
  winners: ScoreKey[];
  /** Registrado como empate (RF-05.8). */
  draw: boolean;
  /**
   * Encerrada sem vencedor no meio (RF-05.11): ninguém vence, fica no histórico e
   * fica fora do ranking.
   */
  stopped?: boolean;
};

type MatchCore = {
  table?: ComponentState;
  config: MatchConfig;
  turns: TurnState;
  score: ScoreSheet;
  status: 'playing' | 'finished';
  result: MatchResult | null;
  /**
   * Vencedores que o grupo já recusou encerrar (RF-05.7, "continuar jogando").
   * O app só pergunta de novo quando os vencedores mudarem.
   */
  dismissedVictory: ScoreKey[] | null;
  /** Nome de quem saiu no meio, para o placar congelado continuar legível (RF-01.7). */
  departed?: Record<PlayerId, string>;
  /** Letra e conferência da rodada no jogo Stop (STP-01). Ausente nas outras partidas. */
  stop?: StopGame;
  /** Listas, ordem e palpites do jogo Meu top 5 (TOP-01). Ausente nas outras partidas. */
  top5?: Top5Game;
  /**
   * Times da partida (do último sorteio), mais quem entrou no meio. Servem para
   * creditar vitórias de time aos jogadores no resumo da sessão (RF-01.8).
   */
  teams?: Teams;
  /** Número da vez em que a rodada atual começou (RF-03.10). Ausente = 0. */
  roundStartTurn?: number;
  /** Palavras da vez no jogo Palavra proibida (PRO-01). Ausente nas outras partidas. */
  proibida?: ForbiddenGame;
};

/** Ações que podem ser desfeitas (RF-11.1). */
export type UndoableAction =
  | 'counter'
  | 'points'
  | 'closeRound'
  | 'pass'
  | 'skip'
  | 'reverse'
  | 'eliminate'
  | 'shuffle'
  | 'finish';

export const undoLabel: Record<UndoableAction, string> = {
  counter: 'Desfazer ajuste de contador',
  points: 'Desfazer pontos',
  closeRound: 'Desfazer fim da rodada',
  pass: 'Desfazer passagem de vez',
  skip: 'Desfazer pulo',
  reverse: 'Desfazer inversão',
  eliminate: 'Desfazer eliminação',
  shuffle: 'Desfazer sorteio da ordem',
  finish: 'Desfazer fim da partida',
};

export type MatchState = MatchCore & {
  /** Único nível de desfazer (RF-11.2): a última ação e o estado anterior a ela. */
  undo: { action: UndoableAction; previous: MatchCore } | null;
};

export type MatchAction =
  | { type: 'counter'; id: string; key: ScoreKey; direction: 1 | -1 }
  | { type: 'addPoints'; key: ScoreKey; delta: number }
  | { type: 'setRoundPoints'; key: ScoreKey; value: number }
  | { type: 'closeRound'; inputs?: Values; adjustments?: Record<ScoreKey, number> }
  /**
   * Passa a vez. Com `hit`, soma antes os pontos por acerto (RF-05.12); com
   * `closeRound`, fecha a rodada (RF-03.10). Tudo vira um só passo de desfazer.
   */
  | {
      type: 'pass';
      inputs?: Values;
      hit?: boolean;
      closeRound?: boolean;
      adjustments?: Record<ScoreKey, number>;
    }
  | { type: 'skip' }
  | { type: 'reverse' }
  | { type: 'eliminate'; seat?: number }
  | { type: 'shuffleOrder'; random: Random }
  | { type: 'dismissVictory' }
  /**
   * Encerra a partida. Com empate e "Grupo decide" (RF-05.8), o grupo escolhe um
   * vencedor (`winners`), mantém o empate (`tie: 'draw'`) ou fica sem vencedor
   * (`tie: 'none'`). `stopped` encerra sem vencedor a qualquer momento (RF-05.11).
   */
  | { type: 'finish'; winners?: ScoreKey[]; tie?: TieOutcome; stopped?: boolean }
  | { type: 'undo' };

/** Saída do desempate manual sem escolher um vencedor (RF-05.8). */
export type TieOutcome = 'draw' | 'none';

export type NewMatch = {
  config: MatchConfig;
  players: readonly PlayerId[];
  /** Partida do jogo Stop (STP-01). */
  stop?: StopGame;
  /** Partida do jogo Meu top 5 (TOP-01). */
  top5?: Top5Game;
  /** Times do último sorteio. Obrigatórios nos modos por time. */
  teams: Teams;
  order?: readonly number[];
  /** Partida do jogo Palavra proibida (PRO-01). */
  proibida?: ForbiddenGame;
};

export type MatchSetupError = 'noPlayers' | 'needsTeams' | 'invalidTable';

export const matchSetupErrorMessage: Record<MatchSetupError, string> = {
  noPlayers: 'A partida precisa de pelo menos 1 jogador.',
  invalidTable: 'Confira os componentes e a quantidade de jogadores da mesa.',
  needsTeams: 'Sorteie os times antes de jogar por time.',
};

/** Precisa de times quando a vez ou o placar é por time. */
export function needsTeams(config: MatchConfig): boolean {
  return (
    config.turnUnit === 'team' ||
    config.turnUnit === 'teamRotation' ||
    (config.table?.score !== false && config.scoring.by === 'team') ||
    !!config.table?.components.some((c) => c.scope === 'team')
  );
}

/** RF-21. Rejeita mesas vazias ou incompatíveis também na importação. */
export function acceptsTable(config: MatchConfig) {
  const t = config.table;
  if (t === undefined) return true;
  return (
    validTable(t) &&
    (t.score || !!t.components.length || !!config.shortcuts?.length || hasTurns(config.turnUnit)) &&
    !(t.eliminate && config.turnUnit === 'team') &&
    (t.score ||
      (!config.hitPoints && !config.adjustOnClose && config.scoring.win.end.type === 'manual'))
  );
}

export function createMatch(
  setup: NewMatch,
): { ok: true; match: MatchState } | { ok: false; error: MatchSetupError } {
  const { config, players, teams, order, proibida } = setup;
  if (players.length === 0) return { ok: false, error: 'noPlayers' };
  if (config.table && (!acceptsTable(config) || players.length < (config.table.minPlayers ?? 1)))
    return { ok: false, error: 'invalidTable' };
  const usableTeams = teams.filter((team) => team.length > 0);
  if (needsTeams(config) && usableTeams.length < 2) return { ok: false, error: 'needsTeams' };
  const competitors =
    config.table?.score === false
      ? []
      : config.scoring.by === 'player'
        ? players.map(playerKey)
        : usableTeams.map((_, i) => teamKey(i));
  return {
    ok: true,
    match: {
      config,
      turns: createTurnState({ unit: config.turnUnit, players, teams: usableTeams, order }),
      score: createScoreSheet(competitors),
      ...(config.table ? { table: createTable(config.table, players, usableTeams.length) } : {}),
      status: 'playing',
      ...(setup.stop ? { stop: setup.stop } : {}),
      ...(setup.top5 ? { top5: setup.top5 } : {}),
      result: null,
      dismissedVictory: null,
      teams: usableTeams.map((team) => [...team]),
      ...(proibida ? { proibida } : {}),
      undo: null,
    },
  };
}

function core(state: MatchState): MatchCore {
  const { undo: _undo, ...rest } = state;
  return rest;
}

/** Aplica `next` guardando o estado atual para desfazer. Sem mudança, nada é registrado. */
function record(state: MatchState, action: UndoableAction, next: MatchCore): MatchState {
  if (
    next.table === state.table &&
    next.turns === state.turns &&
    next.score === state.score &&
    next.status === state.status
  ) {
    return state;
  }
  return { ...next, undo: { action, previous: core(state) } };
}

const sameKeys = (a: readonly string[] | null, b: readonly string[]) =>
  a != null && a.length === b.length && a.every((k) => b.includes(k));

/** Placar que o grupo confere antes de fechar. O último acerto ainda não foi salvo. */
export function scoreAfterHit(state: MatchState, hit?: boolean): ScoreSheet {
  const key = hit ? hitScoreKey(state) : null;
  return key && state.config.hitPoints
    ? addPoints(state.score, state.config.scoring, key, state.config.hitPoints)
    : state.score;
}

/** RF-05.13: todos os ajustes entram na rodada aberta, com um só desfazer e uma só avaliação de vitória. */
function closeWithAdjustments(
  score: ScoreSheet,
  config: ScoringConfig,
  adjustments?: Record<ScoreKey, number>,
) {
  for (const [key, delta] of Object.entries(adjustments ?? {})) {
    score = addPoints(score, config, key, delta);
  }
  return closeRound(score);
}

export function applyAction(state: MatchState, action: MatchAction): MatchState {
  if (action.type === 'undo') {
    return state.undo ? { ...state.undo.previous, undo: null } : state;
  }
  const playing = state.status === 'playing';
  const { config } = state;
  const table = config.table;
  const scoring = table?.score !== false;
  const teams = state.teams?.length ?? 0;
  if (!scoring && (action.type === 'addPoints' || action.type === 'setRoundPoints')) return state;
  let settled = state.table;
  let nextTurns = state.turns;
  if (
    playing &&
    table &&
    state.table &&
    (action.type === 'closeRound' || (action.type === 'pass' && action.closeRound))
  ) {
    const result = settleTable(table, state.table, teams, action.inputs);
    if (!result) return state;
    settled = result;
    for (const key of result.rounds[result.rounds.length - 1].eliminated) {
      if (nextTurns.unit === 'player' || nextTurns.unit === 'teamRotation')
        nextTurns = eliminate(nextTurns, Number(key.slice(2)));
    }
  }
  switch (action.type) {
    case 'counter': {
      if (!playing || !table || !state.table) return state;
      return record(state, 'counter', {
        ...state,
        table: stepCounter(table, state.table, action.id, action.key, action.direction, teams),
      });
    }
    case 'addPoints':
      if (!playing) return state;
      return record(state, 'points', {
        ...state,
        score: addPoints(state.score, config.scoring, action.key, action.delta),
      });
    case 'setRoundPoints':
      if (!playing) return state;
      return record(state, 'points', {
        ...state,
        score: setRoundPoints(state.score, config.scoring, action.key, action.value),
      });
    case 'closeRound':
      if (!playing) return state;
      return record(state, 'closeRound', {
        ...state,
        ...(settled ? { table: settled } : {}),
        turns: nextTurns,
        score: scoring
          ? closeWithAdjustments(state.score, config.scoring, action.adjustments)
          : state.score,
        roundStartTurn: nextTurns.turnNumber,
      });
    case 'pass': {
      if (!playing || !hasTurns(config.turnUnit)) return state;
      const score = scoreAfterHit(state, action.hit);
      const turns =
        nextTurns.turnNumber !== state.turns.turnNumber ? nextTurns : passTurn(nextTurns);
      if (action.closeRound) {
        return record(state, 'pass', {
          ...state,
          ...(settled ? { table: settled } : {}),
          score: scoring ? closeWithAdjustments(score, config.scoring, action.adjustments) : score,
          turns,
          // A próxima rodada começa com quem recebe a vez.
          roundStartTurn: turns.turnNumber,
        });
      }
      return record(state, 'pass', { ...state, score, turns });
    }
    case 'skip':
      if (!playing || !hasTurns(config.turnUnit) || !config.rules.skip) return state;
      return record(state, 'skip', { ...state, turns: skipTurn(state.turns) });
    case 'reverse':
      if (!playing || !hasTurns(config.turnUnit) || !config.rules.reverse) return state;
      return record(state, 'reverse', { ...state, turns: reverseDirection(state.turns) });
    case 'eliminate': {
      if (!playing || !hasTurns(config.turnUnit) || !config.rules.eliminate) return state;
      const turns = eliminate(state.turns, action.seat);
      if (turns === state.turns) return state;
      const seat = turns.eliminated.at(-1);
      if (!state.table || seat === undefined)
        return record(state, 'eliminate', { ...state, turns });
      const eliminated =
        turns.unit === 'team'
          ? [teamKey(seat), ...(state.turns.members[seat] ?? []).map(playerKey)]
          : [playerKey(seat)];
      return record(state, 'eliminate', {
        ...state,
        turns,
        table: {
          ...state.table,
          eliminated: [...new Set([...state.table.eliminated, ...eliminated])],
        },
      });
    }
    case 'shuffleOrder':
      if (!playing || !hasTurns(config.turnUnit)) return state;
      return record(state, 'shuffle', {
        ...state,
        turns: shuffleOrder(state.turns, action.random),
      });
    case 'dismissVictory': {
      const winners = pendingVictory(state);
      if (!winners) return state;
      // Não é desfazível: só decide se o app volta a perguntar.
      return { ...state, dismissedVictory: winners };
    }
    case 'finish': {
      if (!playing) return state;
      const result: MatchResult | null = action.stopped
        ? { winners: [], draw: false, stopped: true }
        : resolveResult(state, action.winners, action.tie);
      if (!result) return state;
      return record(state, 'finish', { ...state, status: 'finished', result });
    }
  }
}

/**
 * Vencedores a perguntar "Fulano venceu, encerrar partida?" (RF-05.7), ou null.
 * Fica null depois que o grupo escolhe continuar, até os vencedores mudarem.
 */
export function pendingVictory(state: MatchState): ScoreKey[] | null {
  if (state.status !== 'playing') return null;
  const winners =
    state.config.table?.score === false && state.table
      ? tableWinners(state.config.table, state.table, true)
      : detectVictory(state.score, state.config.scoring.win);
  if (!winners || (winners.length === 0 && state.config.table?.score !== false)) return null;
  return sameKeys(state.dismissedVictory, winners) ? null : winners;
}

/** Desempate manual pendente (RF-05.8): há empate e o preset pede escolha do grupo. */
export function needsTieBreak(state: MatchState): ScoreKey[] | null {
  if (state.config.table?.score === false) return null;
  const top = leaders(state.score, state.config.scoring.win);
  return top.length > 1 && state.config.scoring.tie === 'manual' ? top : null;
}

/**
 * Resultado ao encerrar. Com empate e desempate manual, `chosen` precisa trazer
 * um vencedor entre os empatados, ou `tie` diz se o grupo manteve o empate ou
 * preferiu ficar sem vencedor; sem isso, a partida não encerra.
 */
function resolveResult(
  state: MatchState,
  chosen?: ScoreKey[],
  tie?: TieOutcome,
): MatchResult | null {
  if (state.config.table?.score === false && state.table) {
    const winners = tableWinners(state.config.table, state.table) ?? [];
    return { winners, draw: winners.length > 1 };
  }
  const top = leaders(state.score, state.config.scoring.win);
  if (top.length <= 1) return { winners: top, draw: false };
  if (state.config.scoring.tie === 'draw' || tie === 'draw') return { winners: top, draw: true };
  if (tie === 'none') return { winners: [], draw: false };
  const picked = (chosen ?? []).filter((k) => top.includes(k));
  return picked.length === 1 ? { winners: picked, draw: false } : null;
}

export function matchTurn(state: MatchState): TurnHolder {
  return currentTurn(state.turns);
}

/**
 * Quem recebe os pontos por acerto (RF-05.12): no placar por jogador, o jogador da
 * vez; no placar por time, o time da vez (ou o time do jogador da vez). Null quando
 * não há a quem dar, ex.: vez por time com placar por jogador.
 */
export function hitScoreKey(state: MatchState): ScoreKey | null {
  const holder = matchTurn(state);
  if (state.config.scoring.by === 'player') {
    return holder.player != null ? playerKey(holder.player) : null;
  }
  if (holder.team != null) return teamKey(holder.team);
  if (holder.player == null) return null;
  const team = (state.teams ?? []).findIndex((t) => t.includes(holder.player as PlayerId));
  return team >= 0 ? teamKey(team) : null;
}

/** A partida pergunta se acertou ao passar a vez? (RF-05.12) */
export function asksHit(state: MatchState): boolean {
  return !!state.config.hitPoints && hitScoreKey(state) !== null;
}

/**
 * É a última vez da rodada (RF-03.10)? Conta as vezes desde que a rodada começou: a
 * rodada completa tem `roundLength` vezes. Se o grupo não fechar a rodada, a pergunta
 * volta no fim da próxima volta.
 */
export function isLastTurnOfRound(state: MatchState): boolean {
  const length = roundLength(state.turns);
  if (state.status !== 'playing' || length === 0) return false;
  const played = state.turns.turnNumber - (state.roundStartTurn ?? 0);
  return played >= 0 && (played + 1) % length === 0;
}

/**
 * Jogador saiu no meio da partida (RF-01.7). Sai da ordem e, no placar por jogador,
 * fica com os pontos congelados. Não é desfazível e limpa o desfazer (suposição: o
 * estado anterior teria um jogador que não existe mais na sessão).
 */
export function removePlayerFromMatch(
  state: MatchState,
  playerId: PlayerId,
  name?: string,
): MatchState {
  const turns = removePlayerFromTurns(state.turns, playerId);
  const score =
    state.config.scoring.by === 'player'
      ? freezeCompetitor(state.score, playerKey(playerId))
      : state.score;
  const table = state.table?.players.includes(playerId)
    ? { ...state.table, players: state.table.players.filter((id) => id !== playerId) }
    : state.table;
  if (table === state.table && turns === state.turns && score === state.score) return state;
  const departed = name != null ? { ...state.departed, [playerId]: name } : state.departed;
  // PRO-05.3: quem descrevia saiu, então a vez recomeça com o próximo do time. Na conferência, a
  // vez já foi jogada: os pontos continuam valendo, a não ser que o time tenha acabado.
  const before = currentTurn(state.turns);
  const after = currentTurn(turns);
  const restart = state.proibida?.turn?.over
    ? after.team !== before.team
    : after.player !== before.player;
  const proibida = state.proibida && restart ? { ...state.proibida, turn: null } : state.proibida;
  return {
    ...state,
    turns,
    score,
    departed,
    ...(table ? { table } : {}),
    ...(proibida ? { proibida } : {}),
    undo: null,
  };
}

/**
 * Jogador chegou no meio da partida (RF-01.7). Entra no fim da volta ou no time
 * escolhido e, no placar por jogador, com os pontos informados.
 */
export function addPlayerToMatch(
  state: MatchState,
  playerId: PlayerId,
  options: { team?: number; points?: number } = {},
): MatchState {
  const turns = addPlayerToTurns(state.turns, playerId, options.team);
  const team = options.team;
  const teams =
    team != null && state.teams?.[team] && !state.teams[team].includes(playerId)
      ? state.teams.map((t, i) => (i === team ? [...t, playerId] : t))
      : state.teams;
  const score =
    state.config.table?.score !== false && state.config.scoring.by === 'player'
      ? addCompetitor(state.score, state.config.scoring, playerKey(playerId), options.points)
      : state.score;
  // Sem turno (RF-03.8) e placar por time, só a lista de times muda.
  const table =
    state.table && state.config.table
      ? joinTable(state.config.table, state.table, playerId)
      : state.table;
  if (
    table === state.table &&
    turns === state.turns &&
    score === state.score &&
    teams === state.teams
  )
    return state;
  return { ...state, turns, score, teams, ...(table ? { table } : {}), undo: null };
}

/** O time com menos jogadores: o padrão para quem chega numa partida por time (RF-01.7). */
export function smallestTeam(teams: Teams): number {
  return teams.reduce((best, team, i) => (team.length < teams[best].length ? i : best), 0);
}

/**
 * Quem tinha saído voltou, com o mesmo id (RF-01.7). No placar por jogador, a linha dele volta a
 * valer com os pontos que tinha. Por time, volta para o de antes ou, se não tinha um, para o menor.
 * Quem já estava eliminado continua fora da ordem. Limpa o desfazer, como a saída.
 */
export function returnPlayerToMatch(state: MatchState, playerId: PlayerId): MatchState {
  let team: number | undefined;
  if (needsTeams(state.config)) {
    const teams = state.teams ?? state.turns.members;
    const previous = teams.findIndex((t) => t.includes(playerId));
    team = previous >= 0 ? previous : smallestTeam(teams);
  }
  const seat = state.turns.unit === 'team' ? team : playerId;
  const eliminated = seat != null && state.turns.eliminated.includes(seat);
  const base: MatchState = {
    ...state,
    score: unfreezeCompetitor(state.score, playerKey(playerId)),
  };
  const next = addPlayerToMatch(base, playerId, { team });
  return { ...next, turns: eliminated ? state.turns : next.turns, undo: null };
}

/** O que pode mudar durante a partida (RF-10.5). */
export type MatchSettingsChange = {
  automatic?: boolean;
  adjustOnClose?: boolean;
  /** null desliga o timer. */
  timer?: MatchTimer | null;
  /** Como mostrar a ordem dos turnos (RF-03.9). */
  orderView?: OrderView;
  end?: WinCondition['end'];
};

/** Aplica a mudança a uma configuração (da partida ou do preset, RF-10.5). */
export function applySettingsToConfig(
  config: MatchConfig,
  change: MatchSettingsChange,
): MatchConfig {
  const { timer: _timer, ...rest } = config;
  const scoringEnabled = config.table?.score !== false;
  const timer = change.timer === undefined ? config.timer : (change.timer ?? undefined);
  return {
    ...rest,
    ...(config.table?.difference && change.automatic !== undefined
      ? {
          table: {
            ...config.table,
            difference: { ...config.table.difference, automatic: change.automatic },
          },
        }
      : {}),
    ...(scoringEnabled && change.adjustOnClose !== undefined
      ? { adjustOnClose: change.adjustOnClose }
      : {}),
    ...(timer ? { timer } : {}),
    ...(change.orderView ? { orderView: change.orderView } : {}),
    scoring:
      scoringEnabled && change.end
        ? { ...config.scoring, win: { ...config.scoring.win, end: change.end } }
        : config.scoring,
  };
}

/**
 * Muda a configuração durante a partida (RF-10.5). Não é uma ação de desfazer: a
 * mudança também vale para o estado guardado no desfazer, para ele não trazer de
 * volta a configuração antiga. Se a nova meta já foi atingida, o app volta a
 * perguntar se quer encerrar (RF-05.7).
 */
export function updateMatchSettings(state: MatchState, change: MatchSettingsChange): MatchState {
  if (state.status !== 'playing') return state;
  const apply = (config: MatchConfig) => applySettingsToConfig(config, change);
  return {
    ...state,
    config: apply(state.config),
    dismissedVictory: change.end ? null : state.dismissedVictory,
    undo: state.undo
      ? {
          ...state.undo,
          previous: { ...state.undo.previous, config: apply(state.undo.previous.config) },
        }
      : null,
  };
}

/**
 * Guarda o nome de quem saiu da sessão numa partida de que ele participou, para o
 * placar continuar legível (RF-01.7). Não muda nada se ele não jogou ou já está guardado.
 */
export function rememberDepartedName(
  state: MatchState,
  playerId: PlayerId,
  name: string,
): MatchState {
  if (state.departed?.[playerId] !== undefined) return state;
  const played =
    state.table?.players.includes(playerId) ||
    state.score.competitors.some((key) => competitorPlayers(key, state).includes(playerId));
  if (!played) return state;
  return { ...state, departed: { ...state.departed, [playerId]: name } };
}

/** Jogadores por trás de uma chave do placar: o próprio jogador ou os membros do time. */
export function competitorPlayers(key: ScoreKey, state: MatchState): PlayerId[] {
  const [kind, raw] = key.split(':');
  const id = Number(raw);
  if (kind === 'p') return [id];
  return state.teams?.[id] ?? state.turns.members[id] ?? [];
}

/** Quem saiu no meio de uma mesa (RF-01.7). Quem voltou ou saiu depois do fim está em `players`. */
export function departedTablePlayers(state: MatchState): PlayerId[] {
  return Object.keys(state.departed ?? {})
    .map(Number)
    .filter((id) => !state.table?.players.includes(id));
}

/**
 * Quem participa da partida, inclusive quando a mesa funciona sem placar (RF-21.1). Quem saiu no
 * meio continua na lista, como no placar.
 */
export function matchParticipantIds(state: MatchState): PlayerId[] {
  return state.config.table?.score === false && state.table
    ? [...state.table.players, ...departedTablePlayers(state)]
    : state.score.competitors.flatMap((key) => competitorPlayers(key, state));
}

/** Nome de quem pontua: o jogador ou "Time N" (RF-02.8). */
export function competitorLabel(key: ScoreKey, playerNames: Record<number, string>): string {
  const [kind, raw] = key.split(':');
  const id = Number(raw);
  if (kind === 't') return teamName(id);
  return playerNames[id] ?? 'Jogador removido';
}

/** Lista de nomes em português: "Ana", "Ana e Bruno", "Ana, Bruno e Carla". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Resultado numa linha: "Ana venceu!", "Empate: Ana e Bruno" ou "Sem vencedor". */
export function resultText(winners: readonly string[], draw: boolean): string {
  if (winners.length === 0) return 'Sem vencedor';
  return draw ? `Empate: ${joinNames(winners)}` : `${winners[0]} venceu!`;
}

/** Texto de quem tem a vez (RF-03.1), ex.: "Ana", "Time 2", "Ana (Time 1)". */
export function turnLabel(holder: TurnHolder, playerNames: Record<number, string>): string {
  const player = holder.player != null ? (playerNames[holder.player] ?? '') : '';
  if (holder.team == null) return player;
  const team = teamName(holder.team);
  return player ? `${player} (${team})` : team;
}
