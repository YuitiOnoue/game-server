/**
 * Fodinha (docs/requisitos/jogos/fodinha.md): o caderninho do mestre. O app só guarda
 * as vidas e as apostas de cada jogador e as rodadas fechadas. Pode calcular a
 * penalidade ao fechar a rodada; não elimina ninguém e não registra vencedor.
 */
import { MAX_COUNTER_VALUE, MIN_COUNTER_VALUE } from './counters';

export const DEFAULT_FODINHA_LIVES = 5;
export const MIN_FODINHA_LIVES = 1;
export const MAX_FODINHA_LIVES = 99;
/** A aposta não fica negativa (FOD-02.3); o teto só evita números absurdos. */
export const MAX_FODINHA_BET = 99;
/** FOD-01.1: a Fodinha precisa de pelo menos 2 jogadores na sessão. */
export const MIN_FODINHA_PLAYERS = 2;

/** Vidas e aposta de um jogador, e as vidas que ele tinha quando a rodada abriu. */
export type FodinhaPlayerState = {
  lives: number;
  bet: number;
  roundStartLives: number;
};

/** Resultado de um jogador numa rodada fechada (FOD-03.2). `name` é o nome ao fechar. */
export type FodinhaRoundResult = {
  playerId: number;
  name: string;
  bet: number;
  livesDelta: number;
  /** Ausente nas rodadas fechadas no modo manual. */
  roundsMade?: number;
};

export type FodinhaRound = {
  number: number;
  results: FodinhaRoundResult[];
};

export type FodinhaMode = 'manual' | 'automatic';

export type FodinhaState = {
  /** Ausente em partidas anteriores à apuração automática (modo manual). */
  mode?: FodinhaMode;
  /** RF-14.4: convidados que chegaram pela sala durante esta partida. */
  waiting?: number[];
  initialLives: number;
  /** Rodada atual, começa em 1 (FOD-02.4). */
  round: number;
  /** Por id do jogador. Quem ainda não tem registro usa os valores iniciais (FOD-06.3). */
  players: Record<number, FodinhaPlayerState>;
  /** Rodadas fechadas, da primeira à última (FOD-04). */
  rounds: FodinhaRound[];
};

export type FodinhaPlayer = { id: number; name: string };

export function deferFodinhaGuest(state: FodinhaState, id: number): FodinhaState {
  return { ...state, waiting: [...(state.waiting ?? []), id] };
}

function participants(state: FodinhaState, players: readonly FodinhaPlayer[]) {
  return state.waiting ? players.filter((p) => !state.waiting?.includes(p.id)) : players;
}

/** Joga agora? Quem entrou pela sala no meio espera a próxima partida (FOD-06.3). */
export function isFodinhaPlayer(state: FodinhaState, playerId: number): boolean {
  return !state.waiting?.includes(playerId);
}

/** Linha da tela do jogo (FOD-02.1). */
export type FodinhaRow = { playerId: number; name: string; lives: number; bet: number };

export type FodinhaField = 'lives' | 'bet';

/** As vidas seguem os limites dos contadores (RF-12) e podem ficar negativas (FOD-02.2). */
function clampLives(value: number): number {
  return Math.min(MAX_COUNTER_VALUE, Math.max(MIN_COUNTER_VALUE, value));
}

/** FOD-01.2: começa o jogo com as vidas iniciais escolhidas. */
export function createFodinha(initialLives: number, mode: FodinhaMode = 'automatic'): FodinhaState {
  const lives = Math.round(Math.min(MAX_FODINHA_LIVES, Math.max(MIN_FODINHA_LIVES, initialLives)));
  return { initialLives: lives, mode, round: 1, players: {}, rounds: [] };
}

export function fodinhaMode(state: FodinhaState): FodinhaMode {
  return state.mode ?? 'manual';
}

/** FOD-02: a configuração é alterável sem mexer nas vidas ou apostas. */
export function changeFodinhaMode(state: FodinhaState, mode: FodinhaMode): FodinhaState {
  return fodinhaMode(state) === mode ? state : { ...state, mode };
}

/** FOD-03: prévia da penalidade e das vidas ao fechar. */
export function fodinhaSettlement(lives: number, bet: number, roundsMade: number) {
  const penalty = Math.abs(bet - roundsMade);
  return { penalty, lives: clampLives(lives - penalty) };
}

function playerState(state: FodinhaState, playerId: number): FodinhaPlayerState {
  return (
    state.players[playerId] ?? {
      lives: state.initialLives,
      bet: 0,
      roundStartLives: state.initialLives,
    }
  );
}

/**
 * FOD-02.1 e FOD-06.3: uma linha por jogador da sessão, na ordem da sessão. Quem
 * entrou depois aparece com as vidas iniciais e aposta 0; quem saiu não aparece.
 */
export function fodinhaRows(state: FodinhaState, players: readonly FodinhaPlayer[]): FodinhaRow[] {
  return participants(state, players).map((p) => {
    const { lives, bet } = playerState(state, p.id);
    return { playerId: p.id, name: p.name, lives, bet };
  });
}

/** FOD-02.4: soma das apostas dos jogadores na tela. */
export function betSum(state: FodinhaState, players: readonly FodinhaPlayer[]): number {
  return fodinhaRows(state, players).reduce((sum, row) => sum + row.bet, 0);
}

/** FOD-02.1: − ou + nas vidas ou na aposta de um jogador. */
export function adjustFodinha(
  state: FodinhaState,
  playerId: number,
  field: FodinhaField,
  delta: number,
): FodinhaState {
  if (state.waiting?.includes(playerId)) return state;
  const current = playerState(state, playerId);
  const next =
    field === 'lives'
      ? { ...current, lives: clampLives(current.lives + delta) }
      : { ...current, bet: Math.min(MAX_FODINHA_BET, Math.max(0, current.bet + delta)) };
  return { ...state, players: { ...state.players, [playerId]: next } };
}

/**
 * FOD-03: guarda a aposta e a variação de vidas de cada jogador na tela, zera as
 * apostas e passa para a próxima rodada.
 */
export function closeRound(
  state: FodinhaState,
  players: readonly FodinhaPlayer[],
  roundsMade?: Readonly<Partial<Record<number, number>>>,
): FodinhaState {
  const playing = participants(state, players);
  const automatic = fodinhaMode(state) === 'automatic';
  if (
    automatic &&
    playing.some((p) => {
      const value = roundsMade?.[p.id];
      return value == null || !Number.isInteger(value) || value < 0 || value > MAX_FODINHA_BET;
    })
  ) {
    return state;
  }
  const results: FodinhaRoundResult[] = [];
  const nextPlayers = { ...state.players };
  for (const p of playing) {
    const current = playerState(state, p.id);
    const made = automatic ? roundsMade?.[p.id] : undefined;
    const lives =
      made === undefined
        ? current.lives
        : fodinhaSettlement(current.lives, current.bet, made).lives;
    results.push({
      playerId: p.id,
      name: p.name,
      bet: current.bet,
      livesDelta: lives - current.roundStartLives,
      ...(made === undefined ? {} : { roundsMade: made }),
    });
    nextPlayers[p.id] = { lives, bet: 0, roundStartLives: lives };
  }
  return {
    ...state,
    round: state.round + 1,
    players: nextPlayers,
    rounds: [...state.rounds, { number: state.round, results }],
  };
}

/** FOD-05.2: o que o "Desfazer" vai desfazer, comparando com o estado guardado. */
export function fodinhaUndoLabel(
  previous: FodinhaState | null,
  state: FodinhaState,
  players: readonly FodinhaPlayer[],
): string {
  if (!previous) return 'Desfazer';
  if (previous.round !== state.round) return 'Desfazer fim da rodada';
  for (const { id, name } of players) {
    const before = playerState(previous, id);
    const after = playerState(state, id);
    if (before.lives !== after.lives) return `Desfazer ajuste nas vidas de ${name}`;
    if (before.bet !== after.bet) return `Desfazer ajuste na aposta de ${name}`;
  }
  return 'Desfazer última jogada';
}

/** Texto da variação de vidas: "−2", "+1" ou "0". */
export function formatLivesDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${-delta}`;
  return '0';
}

/** Vidas de um jogador quando a Fodinha foi encerrada (RF-09.4). */
export type FodinhaFinalLives = { playerId: number; name: string; lives: number };

/**
 * RF-09.4: vidas finais dos jogadores na tela ao encerrar, da mais alta para a mais
 * baixa (empatados na ordem da sessão). Retorna null se nada foi jogado (nenhuma
 * rodada fechada e nenhum − ou +), e aí não há o que guardar no histórico.
 */
export function fodinhaFinalLives(
  state: FodinhaState,
  players: readonly FodinhaPlayer[],
  /** Encerrada sem vencedor (RF-05.11): guarda mesmo sem nada jogado. */
  { always = false }: { always?: boolean } = {},
): FodinhaFinalLives[] | null {
  if (!always && state.rounds.length === 0 && Object.keys(state.players).length === 0) return null;
  const rows = fodinhaRows(state, players);
  if (rows.length === 0) return null;
  return rows
    .map(({ playerId, name, lives }) => ({ playerId, name, lives }))
    .sort((a, b) => b.lives - a.lives);
}
