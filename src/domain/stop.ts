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
import type { OneDevice } from './online/one-device';
import type { Random } from './random';
import { currentRoundNumber, playerKey, setRoundPoints } from './scoring';
import type { PlayerId } from './teams';

export const STOP_GAME_NAME = 'Stop';
export const MIN_STOP_PLAYERS = 2;
export const MAX_STOP_ROUNDS = 20;
export const MAX_STOP_CATEGORIES = 12;
export const MAX_STOP_CATEGORY_LENGTH = 30;
export const MAX_STOP_ANSWER_LENGTH = 40;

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

/** STP-01.3: valores ao ligar o timer e ao escolher "Número fixo". */
export const DEFAULT_STOP_SECONDS = 120;
export const DEFAULT_STOP_ROUNDS = 5;

/** STP-03.2: resposta só dele, repetida, em branco ou errada. */
export const STOP_MARKS = [10, 5, 0] as const;
export type StopMark = (typeof STOP_MARKS)[number];

export type StopConfig = {
  categories: string[];
  /** Tempo da rodada (STP-01.3); null = sem timer. */
  seconds: number | null;
  /** null = sem número definido: o app pergunta no fim de cada rodada (STP-01.7). */
  rounds: number | null;
  hardLetters: boolean;
  /** STP-01.8: ausente nas partidas de antes da opção, que tocam. */
  sound?: boolean;
};

export const DEFAULT_STOP_CONFIG: StopConfig = {
  categories: STOP_CATEGORIES.slice(0, 6),
  seconds: DEFAULT_STOP_SECONDS,
  rounds: null,
  hardLetters: false,
  sound: true,
};

/** STP-01.8: o fim da escrita toca, a não ser que o grupo desligue o som. */
export const stopSoundOn = (config: StopConfig): boolean => config.sound !== false;

export type StopRound = {
  letter: string;
  phase: 'writing' | 'scoring';
  /** Tempo que faltava quando a tela fechou; null = ainda não foi guardado. */
  leftMs: number | null;
  /** Categoria que o grupo está conferindo. */
  category: number;
  /**
   * Pontos por categoria (na ordem da configuração) e por jogador. Na rodada online, só o que o
   * host marcou e quem está no papel: o resto vem das respostas (`stopMark`).
   */
  marks: Record<PlayerId, StopMark>[];
  /** STP-05: respostas escritas nos aparelhos, por jogador. Ausente quando a rodada é no papel. */
  answers?: Record<PlayerId, string[]>;
  /** STP-05.4: aparelhos que ainda não mandaram as respostas depois do "Stop!". */
  pending?: PlayerId[];
  /** Quem tocou em "Stop!"; null se o tempo acabou. */
  stoppedBy?: PlayerId | null;
  /** Fim do tempo no relógio do host; null = sem timer. */
  endsAt?: number | null;
};

/** Parte do jogo dentro do estado da partida. Sem `round`, o grupo vai sortear a letra. */
export type StopGame = OneDevice & {
  config: StopConfig;
  used: string[];
  round: StopRound | null;
};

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

const endOf = ({ seconds }: StopConfig, now: number) =>
  seconds === null ? null : now + seconds * 1000;

function withRound(state: MatchState, round: StopRound | null): MatchState {
  return state.stop ? { ...state, stop: { ...state.stop, round } } : state;
}

/**
 * STP-02.1: sorteia a letra da rodada, sem repetir na partida até acabarem. Durante a escrita,
 * troca a letra (STP-02.3). A rodada anterior não pode mais ser desfeita. Com `online`, a rodada
 * é escrita nos aparelhos e o tempo corre no relógio do host (STP-05).
 */
export function drawStopLetter(
  state: MatchState,
  random: Random,
  online?: { now: number },
): MatchState {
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
      round: {
        letter,
        phase: 'writing',
        leftMs: null,
        category: 0,
        marks: [],
        ...(online && { answers: {}, endsAt: endOf(game.config, online.now) }),
      },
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

/**
 * STP-03.1: alguém gritou "Stop!". No papel, todas as respostas começam valendo 10. Na rodada
 * online, espera as respostas de quem tem aparelho (`devices`) e sugere os pontos por elas.
 */
export function callStop(
  state: MatchState,
  { devices = [], by }: { devices?: readonly PlayerId[]; by?: PlayerId | null } = {},
): MatchState {
  const game = state.stop;
  if (state.status !== 'playing' || game?.round?.phase !== 'writing') return state;
  const players = stopPlayers(state);
  const { answers } = game.round;
  const onPaper = players.filter((id) => !answers || (!devices.includes(id) && !answers[id]));
  const marks = game.config.categories.map(
    () => Object.fromEntries(onPaper.map((id) => [id, 10])) as Record<PlayerId, StopMark>,
  );
  return withRound(state, {
    ...game.round,
    phase: 'scoring',
    category: 0,
    marks,
    ...(answers && { pending: players.filter((id) => devices.includes(id)) }),
    ...(answers && by !== undefined && { stoppedBy: by }),
  });
}

/** Resposta sem espaços sobrando nem caracteres de controle. */
export function cleanStopAnswer(raw: string): string {
  return raw
    .replace(/[\p{Cc}\p{Cs}]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_STOP_ANSWER_LENGTH);
}

/** Identifica a letra que está em jogo: resposta de outra rodada ou de outra letra não vale. */
export function stopMoment(matchId: number, state: MatchState): string {
  return [matchId, currentRoundNumber(state.score), state.stop?.round?.letter ?? ''].join(':');
}

/**
 * STP-05.2 e STP-05.4: respostas de um aparelho. Durante a escrita são um rascunho; depois do
 * "Stop!", valem só as finais (`final`) e só uma vez.
 */
export function saveStopAnswers(
  state: MatchState,
  playerId: PlayerId,
  raw: readonly string[],
  final: boolean,
): MatchState {
  const game = state.stop;
  const round = game?.round;
  if (state.status !== 'playing' || !round?.answers) return state;
  if (raw.length !== game!.config.categories.length) return state;
  if (!stopPlayers(state).includes(playerId)) return state;
  const scoring = round.phase === 'scoring';
  if (scoring && !(final && round.pending?.includes(playerId))) return state;
  const answers = raw.map(cleanStopAnswer);
  const same = round.answers[playerId]?.every((old, i) => old === answers[i]);
  if (same && !scoring) return state;
  return withRound(state, {
    ...round,
    answers: { ...round.answers, [playerId]: answers },
    ...(scoring && { pending: round.pending!.filter((id) => id !== playerId) }),
  });
}

/** STP-05.3: "Stop!" pelo aparelho, só com todas as categorias preenchidas. */
export function callStopFromDevice(
  state: MatchState,
  playerId: PlayerId,
  answers: readonly string[],
  devices: readonly PlayerId[],
): MatchState {
  if (!answers.every((answer) => cleanStopAnswer(answer))) return state;
  const written = saveStopAnswers(state, playerId, answers, true);
  // Outra pessoa parou antes: as respostas valem do mesmo jeito.
  if (state.stop?.round?.phase !== 'writing' || !written.stop?.round?.answers?.[playerId]) {
    return written;
  }
  return saveStopAnswers(callStop(written, { devices, by: playerId }), playerId, answers, true);
}

/** STP-05.3: o tempo da rodada online acabou. */
export function expireStop(
  state: MatchState,
  now: number,
  devices: readonly PlayerId[],
): MatchState {
  const endsAt = state.stop?.round?.endsAt;
  return endsAt != null && now >= endsAt ? callStop(state, { devices, by: null }) : state;
}

/** STP-04.2: ao desfazer o fim durante a escrita online, o tempo recomeça inteiro. */
export function restartStopClock(state: MatchState, now: number): MatchState {
  const game = state.stop;
  if (state.status !== 'playing' || game?.round?.phase !== 'writing' || !game.round.answers) {
    return state;
  }
  return withRound(state, { ...game.round, endsAt: endOf(game.config, now) });
}

/** STP-05.5: 0 para vazia ou com outra letra, 5 para repetida (acentos não contam) e 10 para única. */
function suggestedMark(round: StopRound, category: number, playerId: PlayerId): StopMark {
  const letter = round.letter.toLowerCase();
  const keyOf = (answers: string[] | undefined) => gameKey(answers?.[category] ?? '');
  const own = keyOf(round.answers?.[playerId]);
  if (!own.startsWith(letter)) return 0;
  const repeated = Object.entries(round.answers ?? {}).some(
    ([id, answers]) => Number(id) !== playerId && keyOf(answers) === own,
  );
  return repeated ? 5 : 10;
}

/** Pontos de um jogador numa categoria: o que o host marcou ou, sem marca, o que o app sugere. */
export function stopMark(round: StopRound, category: number, playerId: PlayerId): StopMark {
  return round.marks[category]?.[playerId] ?? suggestedMark(round, category, playerId);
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
  return round.marks.reduce<number>((sum, _, i) => sum + stopMark(round, i, playerId), 0);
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
