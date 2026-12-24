/**
 * Jogo Stop, ou Adedonha (docs/requisitos/jogos/stop.md, STP-01 a STP-04).
 * TypeScript puro: sem dependência de React Native ou do banco.
 *
 * É uma partida por jogador e sem turno (RF-03.8), com placar por rodada (RF-05.2). Cada um
 * escreve no papel; este módulo cuida da letra da rodada e da conferência das respostas.
 */
import { LETTERS } from './dice';
import { gameKey } from './ranking';
import { applyAction, type MatchConfig, type MatchState } from './match';
import type { Random } from './random';
import { currentRoundNumber, playerKey, setRoundPoints } from './scoring';
import type { PlayerId } from './teams';

export const STOP_GAME_NAME = 'Stop';
export const MIN_STOP_PLAYERS = 2;
export const MAX_STOP_ROUNDS = 20;
export const MAX_STOP_CATEGORIES = 12;
export const MAX_STOP_CATEGORY_LENGTH = 30;

/** STP-01.2: categorias sugeridas; as primeiras já vêm marcadas. */
export const STOP_CATEGORIES = [
  'Nome',
  'Animal',
  'Comida',
  'Objeto',
  'Cor',
  'Lugar',
  'Profissão',
  'Marca',
  'Filme ou série',
  'Parte do corpo',
] as const;

/** STP-01.4: letras que ficam de fora, a não ser que o grupo queira. */
export const HARD_LETTERS: readonly string[] = ['K', 'Q', 'W', 'X', 'Y', 'Z'];

/** STP-01.3: tempo da rodada, em segundos; null = sem timer. */
export const STOP_ROUND_OPTIONS = [null, 60, 120, 180] as const;
export type StopRoundSeconds = (typeof STOP_ROUND_OPTIONS)[number];

/** STP-03.2: resposta só dele, repetida, em branco ou errada. */
export const STOP_MARKS = [10, 5, 0] as const;
export type StopMark = (typeof STOP_MARKS)[number];

export type StopConfig = {
  categories: string[];
  seconds: StopRoundSeconds;
  /** null = sem número definido: o app pergunta no fim de cada rodada (STP-01.7). */
  rounds: number | null;
  hardLetters: boolean;
};

export const DEFAULT_STOP_CONFIG: StopConfig = {
  categories: STOP_CATEGORIES.slice(0, 6),
  seconds: 120,
  rounds: 5,
  hardLetters: false,
};

export type StopRound = {
  letter: string;
  phase: 'writing' | 'scoring';
  /** Tempo que faltava quando a tela fechou; null = ainda não foi guardado. */
  leftMs: number | null;
  /** Categoria que o grupo está conferindo. */
  category: number;
  /** Pontos por categoria (na ordem da configuração) e por jogador. */
  marks: Record<PlayerId, StopMark>[];
};

/** Parte do jogo dentro do estado da partida. Sem `round`, o grupo vai sortear a letra. */
export type StopGame = { config: StopConfig; used: string[]; round: StopRound | null };

export function stopMatchConfig(config: StopConfig): MatchConfig {
  return {
    turnUnit: 'none',
    rules: { reverse: false, skip: false, eliminate: false },
    scoring: {
      by: 'player',
      allowNegative: false,
      win: {
        winner: 'highest',
        end: config.rounds === null ? { type: 'manual' } : { type: 'rounds', count: config.rounds },
      },
      tie: 'draw',
    },
  };
}

export type StopCategoryError = 'empty' | 'duplicate' | 'tooMany';

export const stopCategoryErrorMessage: Record<StopCategoryError, string> = {
  empty: 'Escreva a categoria.',
  duplicate: 'Essa categoria já está na lista.',
  tooMany: `O Stop aceita até ${MAX_STOP_CATEGORIES} categorias.`,
};

/** STP-01.2: acrescenta uma categoria digitada, sem repetir (maiúsculas e acentos não contam). */
export function addStopCategory(
  categories: readonly string[],
  text: string,
): { ok: true; categories: string[] } | { ok: false; error: StopCategoryError } {
  const name = text.trim().replace(/\s+/g, ' ').slice(0, MAX_STOP_CATEGORY_LENGTH);
  if (!name) return { ok: false, error: 'empty' };
  if (categories.some((c) => gameKey(c) === gameKey(name)))
    return { ok: false, error: 'duplicate' };
  if (categories.length >= MAX_STOP_CATEGORIES) return { ok: false, error: 'tooMany' };
  return { ok: true, categories: [...categories, name] };
}

export function stopLetters(config: StopConfig): string[] {
  return LETTERS.filter((letter) => config.hardLetters || !HARD_LETTERS.includes(letter));
}

function withRound(state: MatchState, round: StopRound | null): MatchState {
  return state.stop ? { ...state, stop: { ...state.stop, round } } : state;
}

/**
 * STP-02.1: sorteia a letra da rodada, sem repetir na partida até acabarem. Durante a escrita,
 * troca a letra (STP-02.3). A rodada anterior não pode mais ser desfeita.
 */
export function drawStopLetter(state: MatchState, random: Random): MatchState {
  const game = state.stop;
  if (state.status !== 'playing' || !game || game.round?.phase === 'scoring') return state;
  const all = stopLetters(game.config);
  const fresh = all.filter((letter) => !game.used.includes(letter));
  const restarted = fresh.length === 0;
  // Ao recomeçar, a letra que está na tela não sai de novo em seguida.
  const pool = restarted ? all.filter((letter) => letter !== game.used.at(-1)) : fresh;
  const letter = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return {
    ...state,
    stop: {
      ...game,
      used: restarted ? [letter] : [...game.used, letter],
      round: { letter, phase: 'writing', leftMs: null, category: 0, marks: [] },
    },
    undo: null,
  };
}

/**
 * STP-02.4: guarda o tempo que falta ao sair da tela. Com a letra já trocada, o tempo da
 * anterior não vale mais.
 */
export function saveStopTime(state: MatchState, letter: string, leftMs: number): MatchState {
  const round = state.stop?.round;
  if (state.status !== 'playing' || round?.phase !== 'writing' || round.letter !== letter) {
    return state;
  }
  return withRound(state, { ...round, leftMs });
}

/** Quem está jogando agora: quem saiu fica no placar, fora da conferência. */
export function stopPlayers(state: MatchState): PlayerId[] {
  return state.score.competitors
    .filter((key) => !state.score.frozen.includes(key))
    .map((key) => Number(key.slice(2)));
}

/** STP-03.1: alguém gritou "Stop!". Todas as respostas começam valendo 10. */
export function callStop(state: MatchState): MatchState {
  const game = state.stop;
  if (state.status !== 'playing' || game?.round?.phase !== 'writing') return state;
  const players = stopPlayers(state);
  const marks = game.config.categories.map(
    () => Object.fromEntries(players.map((id) => [id, 10])) as Record<PlayerId, StopMark>,
  );
  return withRound(state, { ...game.round, phase: 'scoring', category: 0, marks });
}

/** STP-03.2: pontos de um jogador numa categoria. */
export function markStopAnswer(
  state: MatchState,
  category: number,
  playerId: PlayerId,
  mark: StopMark,
): MatchState {
  const round = state.stop?.round;
  if (state.status !== 'playing' || round?.phase !== 'scoring' || !round.marks[category]) {
    return state;
  }
  const marks = round.marks.map((m, i) => (i === category ? { ...m, [playerId]: mark } : m));
  return withRound(state, { ...round, marks });
}

/** STP-03.3: vai para outra categoria da conferência. */
export function goToStopCategory(state: MatchState, category: number): MatchState {
  const round = state.stop?.round;
  if (state.status !== 'playing' || round?.phase !== 'scoring' || !round.marks[category]) {
    return state;
  }
  return withRound(state, { ...round, category });
}

/** Soma de um jogador na rodada. Quem chegou durante a conferência não tem respostas. */
export function stopRoundPoints(round: StopRound, playerId: PlayerId): number {
  return round.marks.reduce((sum, marks) => sum + (marks[playerId] ?? 0), 0);
}

/** A rodada atual é a última da partida? Sem número de rodadas, só o grupo encerra. */
export function isFinalStopRound(state: MatchState): boolean {
  const rounds = state.stop?.config.rounds ?? null;
  return rounds !== null && currentRoundNumber(state.score) >= rounds;
}

/** STP-01.7: rodada fechada numa partida sem número de rodadas; o grupo continua ou encerra. */
export function asksForAnotherStopRound(state: MatchState): boolean {
  const game = state.stop;
  return (
    state.status === 'playing' &&
    !!game &&
    game.config.rounds === null &&
    !game.round &&
    currentRoundNumber(state.score) > 1
  );
}

/**
 * STP-03.4: soma os pontos, fecha a rodada e, na última, encerra a partida. Tudo é um só passo
 * de desfazer (RF-11), que volta para a conferência.
 */
export function closeStopRound(state: MatchState): MatchState {
  const round = state.stop?.round;
  if (state.status !== 'playing' || round?.phase !== 'scoring') return state;
  const { undo: _undo, ...previous } = state;
  const final = isFinalStopRound(state);
  const score = stopPlayers(state).reduce(
    (sheet, id) =>
      setRoundPoints(sheet, state.config.scoring, playerKey(id), stopRoundPoints(round, id)),
    state.score,
  );
  const closed = applyAction({ ...state, score }, { type: 'closeRound' });
  const next = final ? applyAction(closed, { type: 'finish' }) : closed;
  return { ...withRound(next, null), undo: { action: final ? 'finish' : 'closeRound', previous } };
}
