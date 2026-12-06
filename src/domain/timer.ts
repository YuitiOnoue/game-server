/**
 * Timer (RF-04): tempo fixo por turno e relógio de xadrez (tempo total por jogador).
 * Regras puras, sem relógio: quem chama informa a hora (`now`, em ms).
 */

/** Duração como "m:ss". */
export function formatSeconds(total: number): string {
  const seconds = Math.max(0, Math.round(total));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Tempo que falta, em ms, como "m:ss" arredondando para cima (0,2 s mostra 0:01). */
export function formatRemaining(ms: number): string {
  return formatSeconds(Math.ceil(Math.max(0, ms) / 1000));
}

export const MIN_TIMER_SECONDS = 10;
export const MAX_TIMER_SECONDS = 60 * 60;

/**
 * RF-04.5: passo do + e − da duração, maior para tempos longos (10 s até 1 min,
 * 30 s até 10 min, 1 min depois).
 */
export function stepDuration(seconds: number, direction: 1 | -1): number {
  const size = direction === 1 ? seconds : seconds - 1;
  const step = size < 60 ? 10 : size < 600 ? 30 : 60;
  return Math.min(MAX_TIMER_SECONDS, Math.max(MIN_TIMER_SECONDS, seconds + direction * step));
}

/** RF-04.3: alerta ao zerar, som e vibração configuráveis. */
export type TimerAlert = { vibrate: boolean; sound: boolean };

export type TimerMode = 'turn' | 'chess';

/** Configuração da tela Timer, salva na sessão. */
export type TimerSettings = { mode: TimerMode; seconds: number; alert: TimerAlert };

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  mode: 'turn',
  seconds: 60,
  alert: { vibrate: true, sound: true },
};

/** Completa e corrige uma configuração salva. */
export function normalizeTimerSettings(
  saved: Partial<TimerSettings> | null | undefined,
): TimerSettings {
  const seconds = Math.round(saved?.seconds ?? DEFAULT_TIMER_SETTINGS.seconds);
  return {
    mode: saved?.mode === 'chess' ? 'chess' : 'turn',
    seconds: Math.min(MAX_TIMER_SECONDS, Math.max(MIN_TIMER_SECONDS, seconds)),
    alert: { ...DEFAULT_TIMER_SETTINGS.alert, ...saved?.alert },
  };
}

/**
 * RF-04.6: timer por turno dentro da partida. Ao zerar, só avisa ou avisa e passa a
 * vez sozinho.
 */
export type MatchTimer = { seconds: number; onExpire: 'alert' | 'pass'; alert: TimerAlert };

// ---------------------------------------------------------------------------
// Relógio de xadrez (RF-04.2, RF-04.7)

export type ChessClock = {
  players: { id: number; name: string }[];
  /** Tempo restante de cada jogador, sem contar o trecho que está correndo. */
  remainingMs: number[];
  /** Índice do jogador da vez. */
  current: number;
  /** Desde quando o tempo do jogador da vez está correndo; null = pausado. */
  runningSince: number | null;
  /** Jogadores cujo tempo acabou e que já foram avisados (RF-04.7). */
  expired: number[];
  /** Já foi iniciado alguma vez (para a tela mostrar "Iniciar" ou "Retomar"). */
  started: boolean;
};

/** Relógio novo, pausado, com o mesmo tempo para todos, na ordem dada. */
export function createChessClock(
  players: readonly { id: number; name: string }[],
  seconds: number,
): ChessClock {
  return {
    players: players.map((p) => ({ id: p.id, name: p.name })),
    remainingMs: players.map(() => seconds * 1000),
    current: 0,
    runningSince: null,
    expired: [],
    started: false,
  };
}

/** Tempo que falta para o jogador `index` agora. */
export function clockRemaining(clock: ChessClock, index: number, now: number): number {
  const base = clock.remainingMs[index] ?? 0;
  if (index !== clock.current || clock.runningSince === null) return base;
  return Math.max(0, base - (now - clock.runningSince));
}

/** Guarda o tempo gasto pelo jogador da vez até agora. */
function commit(clock: ChessClock, now: number): ChessClock {
  if (clock.runningSince === null) return clock;
  const remainingMs = clock.remainingMs.map((ms, i) =>
    i === clock.current ? clockRemaining(clock, i, now) : ms,
  );
  return { ...clock, remainingMs, runningSince: now };
}

export function startClock(clock: ChessClock, now: number): ChessClock {
  if (clock.runningSince !== null || clock.players.length === 0) return clock;
  return { ...clock, runningSince: now, started: true };
}

/** RF-04.4: pausar. */
export function pauseClock(clock: ChessClock, now: number): ChessClock {
  if (clock.runningSince === null) return clock;
  return { ...commit(clock, now), runningSince: null };
}

/**
 * Passa a vez para o próximo jogador e deixa o relógio correndo. Quem ficou sem
 * tempo continua na roda: o app só avisa (RF-04.7).
 */
export function nextPlayer(clock: ChessClock, now: number): ChessClock {
  if (clock.players.length === 0) return clock;
  const committed = commit(clock, now);
  return {
    ...committed,
    current: (clock.current + 1) % clock.players.length,
    runningSince: now,
    started: true,
  };
}

/**
 * RF-04.7: jogadores cujo tempo acabou e que ainda não foram avisados. Devolve o
 * relógio com eles marcados, para avisar uma vez só.
 */
export function takeExpired(
  clock: ChessClock,
  now: number,
): { clock: ChessClock; expired: number[] } {
  const expired = clock.players
    .map((_, i) => i)
    .filter((i) => !clock.expired.includes(i) && clockRemaining(clock, i, now) === 0);
  if (expired.length === 0) return { clock, expired };
  return { clock: { ...clock, expired: [...clock.expired, ...expired] }, expired };
}
