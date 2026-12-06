/**
 * Relógio de xadrez (RF-04.10, RF-04.12, RF-04.13): dois lados, tempo total e
 * incremento Fischer. Regras puras, sem relógio: quem chama informa a hora (`now`, em ms).
 */
import { formatRemaining, type ChessTimeControl } from './timer';

export type ChessSide = 0 | 1;

export type ChessClock = {
  control: ChessTimeControl;
  /** Tempo restante de cada lado, sem contar o trecho que está correndo. */
  remainingMs: [number, number];
  /** Lado cujo tempo corre (ou correria, se pausado); null = ainda não começou. */
  current: ChessSide | null;
  /** Desde quando o tempo do lado da vez está correndo; null = parado. */
  runningSince: number | null;
  /** Lado cujo tempo acabou; o relógio para (RF-04.13). */
  flagged: ChessSide | null;
  /** Lances feitos por cada lado (toques que passaram a vez). */
  moves: [number, number];
};

export function createChessClock(control: ChessTimeControl): ChessClock {
  const ms = control.baseSeconds * 1000;
  return {
    control,
    remainingMs: [ms, ms],
    current: null,
    runningSince: null,
    flagged: null,
    moves: [0, 0],
  };
}

const other = (side: ChessSide): ChessSide => (side === 0 ? 1 : 0);

/** Tempo que falta para o lado `side` agora. */
export function chessRemaining(clock: ChessClock, side: ChessSide, now: number): number {
  const base = clock.remainingMs[side];
  if (side !== clock.current || clock.runningSince === null) return base;
  return Math.max(0, base - (now - clock.runningSince));
}

function withRemaining(clock: ChessClock, side: ChessSide, ms: number): [number, number] {
  return side === 0 ? [ms, clock.remainingMs[1]] : [clock.remainingMs[0], ms];
}

/**
 * Toque no lado `side`. Antes de começar, o toque inicia o tempo do outro lado (como
 * nos relógios de verdade, quem joga de pretas aperta primeiro). Durante a partida,
 * só o lado da vez pode tocar: ganha o incremento e passa a vez. Pausado ou com o
 * tempo esgotado, o toque não faz nada.
 */
export function pressChessSide(clock: ChessClock, side: ChessSide, now: number): ChessClock {
  if (clock.flagged !== null) return clock;
  if (clock.current === null) return { ...clock, current: other(side), runningSince: now };
  if (clock.runningSince === null || side !== clock.current) return clock;
  const left = chessRemaining(clock, side, now);
  if (left === 0) return flag(clock, side);
  const moves: [number, number] = [...clock.moves];
  moves[side] += 1;
  return {
    ...clock,
    remainingMs: withRemaining(clock, side, left + clock.control.incrementSeconds * 1000),
    current: other(side),
    runningSince: now,
    moves,
  };
}

function flag(clock: ChessClock, side: ChessSide): ChessClock {
  return {
    ...clock,
    remainingMs: withRemaining(clock, side, 0),
    runningSince: null,
    flagged: side,
  };
}

/** RF-04.4: pausar. */
export function pauseChessClock(clock: ChessClock, now: number): ChessClock {
  if (clock.runningSince === null || clock.current === null) return clock;
  return {
    ...clock,
    remainingMs: withRemaining(clock, clock.current, chessRemaining(clock, clock.current, now)),
    runningSince: null,
  };
}

/** RF-04.4: retomar depois de pausar. */
export function resumeChessClock(clock: ChessClock, now: number): ChessClock {
  if (clock.runningSince !== null || clock.current === null || clock.flagged !== null) return clock;
  return { ...clock, runningSince: now };
}

/**
 * RF-04.13: se o tempo do lado da vez acabou, para o relógio e marca o lado. Devolve
 * `flagged: true` só na hora em que isso acontece, para avisar uma vez.
 */
export function checkChessFlag(
  clock: ChessClock,
  now: number,
): { clock: ChessClock; flagged: boolean } {
  if (clock.runningSince === null || clock.current === null) return { clock, flagged: false };
  if (chessRemaining(clock, clock.current, now) > 0) return { clock, flagged: false };
  return { clock: flag(clock, clock.current), flagged: true };
}

/** Tempo do relógio de xadrez: "m:ss", com décimos abaixo de 10 s ("0:09.4"). */
export function formatChessTime(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe >= 10_000) return formatRemaining(safe);
  const tenths = Math.floor(safe / 100);
  return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
}
