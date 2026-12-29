/**
 * Jogo Palavra proibida (docs/requisitos/jogos/palavra-proibida.md, PRO-01 a PRO-05) e a variante
 * Mímica (docs/requisitos/jogos/mimica.md), com as mesmas vezes e a mesma conferência.
 * TypeScript puro: sem dependência de React Native ou do banco.
 *
 * É uma partida por time com rodízio interno (RF-03.5) e placar por time (RF-05). Este
 * módulo cuida só do que é do jogo: as palavras da vez e a conferência no fim do tempo.
 */
import {
  applyAction,
  hitScoreKey,
  removePlayerFromMatch,
  type MatchConfig,
  type MatchState,
} from './match';
import type { GroupWord } from './group-words';
import type { OneDevice } from './online/one-device';
import type { Random } from './random';
import {
  addPoints,
  currentRoundNumber,
  playerKey,
  totals,
  type ScoreKey,
  type ScoreSheet,
} from './scoring';
import type { PlayerId, Teams } from './teams';
import type { TimerAlert } from './timer';
import { currentTurn } from './turns';

export const FORBIDDEN_GAME_NAME = 'Palavra proibida';
/** MIM-04.2: o mesmo nome do preset de exemplo, para os dois contarem juntos no ranking. */
export const MIME_GAME_NAME = 'Mímica';
/** Categoria da lista inicial que a Mímica já traz escolhida (MIM-01.2). */
export const MIME_CATEGORY = 'Ações para mímica';

/** PRO-01.1: quem descreve precisa de alguém do time para adivinhar. */
export const MIN_FORBIDDEN_TEAM_SIZE = 2;
export const MIN_FORBIDDEN_PLAYERS = 4;
/** PRO-07.1: sem times, um descreve e sobram pelo menos dois para disputar o acerto. */
export const MIN_SOLO_PLAYERS = 3;

/** PRO-01.3: tempo de cada vez, em segundos. */
export const FORBIDDEN_TURN_OPTIONS = [30, 60, 90, 120] as const;
export type ForbiddenTurnSeconds = (typeof FORBIDDEN_TURN_OPTIONS)[number];

export const MAX_FORBIDDEN_ROUNDS = 20;

/** PRO-01.4: maior perda por palavra proibida. */
export const MAX_FORBIDDEN_PENALTY = 10;

export const MAX_MIME_TARGET = 50;

/** O que só a Mímica tem (MIM-01). */
export type MimeOptions = {
  /** MIM-01.4: acertar encerra a vez, em vez de trazer outra palavra. */
  oneWord: boolean;
  /** MIM-01.5: pontos que encerram a partida, no fim da rodada; null = por número de rodadas. */
  target: number | null;
};

export type ForbiddenConfig = {
  /** Presente quando o jogo é a Mímica: sem palavras proibidas. */
  mime?: MimeOptions;
  /** PRO-01.7: palavras que cada jogador escreve; ausente = dicionário. */
  groupWords?: number;
  /** Categoria do dicionário; null = todas (RF-08.7). */
  category: string | null;
  turnSeconds: ForbiddenTurnSeconds;
  /** Rodadas da partida: em cada uma, todos os times jogam uma vez. */
  rounds: number;
  /**
   * PRO-01.4: pontos que o time perde ao falar uma palavra proibida. Partida salva antes desta
   * opção tem `true` (1 ponto) ou `false`; leia com `penaltyPoints`.
   */
  penalty: number | boolean;
  /** PRO-07, MIM-06: "Sem times", cada um por si. Só vale na Partida online; leia com `isSolo`. */
  solo?: boolean;
  /** PRO-01.9: na Partida online, só quem descreve vê a palavra. Ausente = os outros times também. */
  hideFromOthers?: boolean;
  /** PRO-01.9: alerta do fim do tempo na Partida online. Ausente = sem som e sem vibrar. */
  alert?: TimerAlert;
};

export const DEFAULT_FORBIDDEN_CONFIG: ForbiddenConfig = {
  category: null,
  turnSeconds: 60,
  rounds: 3,
  penalty: 0,
};

export const DEFAULT_MIME_CONFIG: ForbiddenConfig & { mime: MimeOptions } = {
  category: MIME_CATEGORY,
  turnSeconds: 60,
  rounds: 3,
  penalty: 0,
  mime: { oneWord: false, target: null },
};

export const forbiddenGameName = ({ mime }: ForbiddenConfig) =>
  mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME;

export const penaltyPoints = ({ penalty }: ForbiddenConfig) => Number(penalty);

const LOUD: TimerAlert = { vibrate: true, sound: true };
export const DEFAULT_ONLINE_ALERT: TimerAlert = { vibrate: false, sound: false };

/** PRO-07, MIM-06: cada um joga por si, e todos adivinham a palavra de quem está na vez? */
export function isSolo({
  config,
  oneDevice,
}: {
  config: ForbiddenConfig;
  oneDevice?: boolean;
}): boolean {
  return !oneDevice && config.solo === true;
}

/** PRO-03.5: a escolha do alerta é da Palavra proibida online; os outros sempre tocam e vibram. */
export function forbiddenAlert({ config, oneDevice }: ForbiddenGame): TimerAlert {
  return oneDevice || config.mime ? LOUD : (config.alert ?? DEFAULT_ONLINE_ALERT);
}

/** PRO-06.2: os outros times recebem a palavra? */
export function othersSeeWord({ config, oneDevice }: ForbiddenGame): boolean {
  return !!oneDevice || !!config.mime || !config.hideFromOthers;
}

/** O que aconteceu com uma palavra da vez. */
export const WORD_OUTCOMES = ['hit', 'skipped', 'foul'] as const;
export type WordOutcome = (typeof WORD_OUTCOMES)[number];

export type ForbiddenWord = GroupWord;

/**
 * PRO-01.7: palavra escrita por alguém do time `team`, que nunca a recebe. Sem times, quem não a
 * recebe é o autor (PRO-07.5).
 */
export type GroupForbiddenWord = ForbiddenWord & {
  team?: number;
  author?: PlayerId;
  used: boolean;
};

/** `by`: quem acertou, só no jogo sem times (PRO-07.3). */
export type ForbiddenResult = { text: string; outcome: WordOutcome; by?: PlayerId };

export type ForbiddenTurn = {
  word: ForbiddenWord;
  results: ForbiddenResult[];
  /** Tempo que faltava quando a vez parou pela última vez. */
  leftMs: number;
  /** `false` = descrevendo; `true` = a vez acabou, conferindo as palavras (PRO-04). */
  over: boolean;
  /** MIM-01.4: o acerto encerrou a vez, mesmo que a conferência o corrija depois. */
  endedByHit?: true;
};

/** Parte do jogo dentro do estado da partida. Sem `turn`, o celular está passando de mão. */
export type ForbiddenGame = OneDevice & {
  config: ForbiddenConfig;
  turn: ForbiddenTurn | null;
  /** Palavras escritas pelo grupo (PRO-01.7); ausente quando vêm do dicionário. */
  bank?: GroupForbiddenWord[];
};

/** PRO-01.1: há 2 ou mais times, e todos têm quem descreva e quem adivinhe? */
export function canPlayForbidden(teams: Teams): boolean {
  const used = teams.filter((team) => team.length > 0);
  return used.length >= 2 && used.every((team) => team.length >= MIN_FORBIDDEN_TEAM_SIZE);
}

export function forbiddenMatchConfig(config: ForbiddenConfig, solo = false): MatchConfig {
  const target = config.mime?.target ?? null;
  return {
    turnUnit: solo ? 'player' : 'teamRotation',
    rules: { reverse: false, skip: false, eliminate: false },
    scoring: {
      by: solo ? 'player' : 'team',
      allowNegative: penaltyPoints(config) > 0,
      win: {
        winner: 'highest',
        end: target === null ? { type: 'rounds', count: config.rounds } : { type: 'score', target },
      },
      tie: 'draw',
    },
  };
}

type WrittenWord = ForbiddenWord & { playerId: PlayerId };

/** PRO-01.7: guarda cada palavra com o time de quem escreveu, na numeração de `teams`. */
export function groupForbiddenBank(
  words: readonly WrittenWord[],
  teams: Teams,
): GroupForbiddenWord[] {
  return words.flatMap(({ playerId, text, forbidden }) => {
    const team = teams.findIndex((members) => members.includes(playerId));
    return team < 0 ? [] : [{ text, forbidden, team, used: false }];
  });
}

/** PRO-07.5: sem times, guarda cada palavra com quem escreveu. */
export function soloForbiddenBank(words: readonly WrittenWord[]): GroupForbiddenWord[] {
  return words.map(({ playerId, text, forbidden }) => ({
    text,
    forbidden,
    author: playerId,
    used: false,
  }));
}

/** Palavras do grupo que ainda não saíram e que quem tem a vez pode receber. */
function groupOptions(state: MatchState): GroupForbiddenWord[] {
  const game = state.proibida;
  const { team, player } = currentTurn(state.turns);
  const words = (game?.bank ?? []).filter((word) => !word.used);
  if (game && isSolo(game)) return words.filter((word) => word.author !== player);
  return team == null ? [] : words.filter((word) => word.team !== team);
}

/** PRO-01.8: antes da vez, faltam palavras dos outros times e o grupo precisa escrever mais? */
export function needsGroupForbidden(state: MatchState): boolean {
  const game = state.proibida;
  return (
    state.status === 'playing' && !!game?.bank && !game.turn && groupOptions(state).length === 0
  );
}

/**
 * PRO-01.7: sorteia para o time da vez uma palavra escrita por outro time. Cada uma sai uma
 * vez só na partida; `null` quando acabam.
 */
export function drawGroupForbidden(
  state: MatchState,
  random: Random,
): { state: MatchState; word: ForbiddenWord } | null {
  const game = state.proibida;
  const options = groupOptions(state);
  if (!game?.bank || options.length === 0) return null;
  const drawn = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
  const bank = game.bank.map((word) => (word === drawn ? { ...word, used: true } : word));
  return {
    state: { ...state, proibida: { ...game, bank } },
    word: { text: drawn.text, forbidden: drawn.forbidden },
  };
}

/**
 * PRO-01.8: soma as palavras novas às que restam. Entram também no estado guardado para
 * desfazer, senão voltar à conferência perderia o que o grupo acabou de escrever.
 */
export function addGroupForbidden(state: MatchState, words: readonly WrittenWord[]): MatchState {
  if (!needsGroupForbidden(state)) return state;
  const added =
    state.proibida && isSolo(state.proibida)
      ? soloForbiddenBank(words)
      : groupForbiddenBank(words, state.turns.members);
  const withWords = <T extends { proibida?: ForbiddenGame }>(target: T): T =>
    target.proibida?.bank
      ? {
          ...target,
          proibida: { ...target.proibida, bank: [...target.proibida.bank, ...added] },
        }
      : target;
  const next = withWords(state);
  return next.undo
    ? { ...next, undo: { ...next.undo, previous: withWords(next.undo.previous) } }
    : next;
}

function withTurn(state: MatchState, turn: ForbiddenTurn | null): MatchState {
  return state.proibida ? { ...state, proibida: { ...state.proibida, turn } } : state;
}

/**
 * PRO-02.2: quem descreve revelou a primeira palavra e o tempo começa. A vez anterior não
 * pode mais ser desfeita.
 */
export function beginForbiddenTurn(state: MatchState, word: ForbiddenWord): MatchState {
  const game = state.proibida;
  if (state.status !== 'playing' || !game || game.turn) return state;
  const leftMs = game.config.turnSeconds * 1000;
  return { ...withTurn(state, { word, results: [], leftMs, over: false }), undo: null };
}

/** MIM-01.4: com uma palavra por vez, o acerto encerra a vez e não precisa de outra palavra. */
export function endsForbiddenTurn(game: ForbiddenGame, outcome: WordOutcome): boolean {
  return outcome === 'hit' && game.config.mime?.oneWord === true;
}

/** PRO-07.2: sem times, quem pode acertar a palavra: todos os da partida, menos quem descreve. */
export function forbiddenGuessers({ turns }: MatchState): PlayerId[] {
  const { player } = currentTurn(turns);
  return turns.unit === 'player' ? turns.order.filter((id) => id !== player) : [];
}

/** O acerto diz quem acertou, quando o jogo é sem times? */
export function canScoreHit(state: MatchState, by: PlayerId | undefined): boolean {
  if (!state.proibida || !isSolo(state.proibida)) return true;
  return by !== undefined && forbiddenGuessers(state).includes(by);
}

/** `by` só entra no acerto do jogo sem times. */
const resultOf = (
  game: ForbiddenGame,
  text: string,
  outcome: WordOutcome,
  by: PlayerId | undefined,
): ForbiddenResult => ({
  text,
  outcome,
  ...(isSolo(game) && outcome === 'hit' && by !== undefined && { by }),
});

/**
 * PRO-03: registra a palavra atual e mostra a próxima. Sem próxima (acabaram as palavras no
 * meio da vez, ou o acerto encerra a vez), ela acaba e vai para a conferência.
 */
export function markForbiddenWord(
  state: MatchState,
  outcome: WordOutcome,
  next: ForbiddenWord | null,
  leftMs: number,
  by?: PlayerId,
): MatchState {
  const game = state.proibida;
  const turn = game?.turn;
  if (state.status !== 'playing' || !turn || turn.over) return state;
  if (outcome === 'hit' && !canScoreHit(state, by)) return state;
  const results = [...turn.results, resultOf(game, turn.word.text, outcome, by)];
  if (endsForbiddenTurn(game, outcome)) {
    return withTurn(state, { ...turn, results, leftMs, over: true, endedByHit: true });
  }
  if (!next) return withTurn(state, { ...turn, results, leftMs, over: true });
  return withTurn(state, { ...turn, word: next, results, leftMs });
}

/** PRO-03.6: guarda o tempo que falta ao pausar ou sair da tela. */
export function pauseForbiddenTurn(state: MatchState, leftMs: number): MatchState {
  const turn = state.proibida?.turn;
  if (state.status !== 'playing' || !turn || turn.over || turn.leftMs === leftMs) return state;
  return withTurn(state, { ...turn, leftMs });
}

/**
 * PRO-04.1: o tempo acabou. A palavra que estava na tela entra como "Pulou", para o grupo
 * poder contá-la se o acerto veio junto com o alarme.
 */
export function endForbiddenTurn(state: MatchState): MatchState {
  const turn = state.proibida?.turn;
  if (state.status !== 'playing' || !turn || turn.over) return state;
  const results = [...turn.results, { text: turn.word.text, outcome: 'skipped' as const }];
  return withTurn(state, { ...turn, results, leftMs: 0, over: true });
}

/**
 * PRO-04.2: corrige uma palavra na conferência. Sem times, um acerto pode ficar sem `by` enquanto
 * o host não escolhe o nome (`missingGuesser`).
 */
export function correctForbiddenWord(
  state: MatchState,
  index: number,
  outcome: WordOutcome,
  by?: PlayerId,
): MatchState {
  const game = state.proibida;
  const turn = game?.turn;
  if (state.status !== 'playing' || !game || !turn?.over || !turn.results[index]) return state;
  if (by !== undefined && !canScoreHit(state, by)) return state;
  const results = turn.results.map((r, i) =>
    i === index ? resultOf(game, r.text, outcome, by) : r,
  );
  return withTurn(state, { ...turn, results });
}

/** PRO-07.4: falta dizer quem acertou alguma palavra? */
export function missingGuesser(game: ForbiddenGame): boolean {
  return (
    isSolo(game) &&
    !!game.turn?.results.some(({ outcome, by }) => outcome === 'hit' && by === undefined)
  );
}

/** PRO-04.3: pontos da vez de quem descreve (ou do time), 1 por acerto, menos os que cada palavra proibida tira. */
export function forbiddenTurnPoints(game: ForbiddenGame): number {
  const results = game.turn?.results ?? [];
  const count = (outcome: WordOutcome) => results.filter((r) => r.outcome === outcome).length;
  return count('hit') - count('foul') * penaltyPoints(game.config);
}

/**
 * A vez atual fecha a rodada? Cada time joga uma vez por rodada (PRO-02.1), sempre na mesma
 * ordem. Vale a posição na ordem, e não a conta das vezes, porque um time pode sair no meio.
 */
export function isLastForbiddenTurn({ turns }: MatchState): boolean {
  return turns.current >= turns.order.length - 1;
}

/** Placar com os pontos da vez: os de quem descreveu (ou do time) e, sem times, 1 a quem acertou (PRO-07.3). */
function withTurnPoints(state: MatchState, game: ForbiddenGame, own: ScoreKey): ScoreSheet {
  const { scoring } = state.config;
  let score = addPoints(state.score, scoring, own, forbiddenTurnPoints(game));
  for (const { by } of game.turn?.results ?? []) {
    if (by !== undefined) score = addPoints(score, scoring, playerKey(by), 1);
  }
  return score;
}

/** A vez atual é a última da partida? */
export function isFinalForbiddenTurn(state: MatchState): boolean {
  const game = state.proibida;
  if (!game || !isLastForbiddenTurn(state)) return false;
  const target = game.config.mime?.target ?? null;
  if (target === null) return currentRoundNumber(state.score) >= game.config.rounds;
  // MIM-01.5: conta a vez que está na conferência; todos jogam o mesmo número de vezes.
  const own = hitScoreKey(state);
  const sums = totals(own === null ? state.score : withTurnPoints(state, game, own));
  return state.score.competitors.some((key) => (sums[key] ?? 0) >= target);
}

/**
 * PRO-04.4: soma os pontos, passa a vez e, quando for o caso, fecha a rodada e encerra a
 * partida. Tudo é um só passo de desfazer (RF-11), que volta para a conferência.
 */
export function confirmForbiddenTurn(state: MatchState): MatchState {
  const game = state.proibida;
  const own = hitScoreKey(state);
  if (state.status !== 'playing' || !game?.turn?.over || own === null || missingGuesser(game)) {
    return state;
  }
  const { undo: _undo, ...previous } = state;
  const final = isFinalForbiddenTurn(state);
  const scored: MatchState = { ...state, score: withTurnPoints(state, game, own) };
  const passed = applyAction(scored, { type: 'pass', closeRound: isLastForbiddenTurn(state) });
  const next = final ? applyAction(passed, { type: 'finish' }) : passed;
  return { ...withTurn(next, null), undo: { action: final ? 'finish' : 'pass', previous } };
}

/**
 * PRO-07.6: jogador saiu da sessão. Com times, vale o `removePlayerFromMatch`. Sem times, a vez de
 * quem descrevia não tem a quem passar: ela acaba aqui, com os pontos se já estava na conferência, e
 * fecha a rodada ou a partida se era a última.
 */
export function removeForbiddenPlayer(
  state: MatchState,
  playerId: PlayerId,
  name?: string,
): MatchState {
  const game = state.proibida;
  if (!game || !isSolo(game) || currentTurn(state.turns).player !== playerId) {
    return removePlayerFromMatch(state, playerId, name);
  }
  const results = game.turn?.over
    ? game.turn.results.filter((r) => r.outcome !== 'hit' || r.by !== undefined)
    : [];
  const word = game.turn?.word ?? { text: '', forbidden: [] };
  const over = withTurn(state, { word, results, leftMs: 0, over: true });
  return removePlayerFromMatch(confirmForbiddenTurn(over), playerId, name);
}
