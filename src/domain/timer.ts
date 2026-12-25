/**
 * Timer (RF-04): tempo fixo por turno e tempo total por jogador ou por time. O relógio de xadrez
 * de dois lados fica em `chess-clock.ts`.
 * Regras puras, sem relógio: quem chama informa a hora (`now`, em ms).
 */

import { teamName } from './teams';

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

/** Duração que o controle de tempo aceita (RF-04.5), em segundos. */
export function isTimerSeconds(value: unknown): value is number {
  return (
    Number.isSafeInteger(value) &&
    (value as number) >= MIN_TIMER_SECONDS &&
    (value as number) <= MAX_TIMER_SECONDS
  );
}

/**
 * RF-04.5: passo do + e − da duração, maior para tempos longos (10 s até 1 min,
 * 30 s até 10 min, 1 min depois).
 */
export function stepDuration(seconds: number, direction: 1 | -1): number {
  const size = direction === 1 ? seconds : seconds - 1;
  const step = size < 60 ? 10 : size < 600 ? 30 : 60;
  return Math.min(MAX_TIMER_SECONDS, Math.max(MIN_TIMER_SECONDS, seconds + direction * step));
}

/** Contagem regressiva: correndo, quando acaba; parada, quanto falta (RF-04.1, RF-04.4). */
export type CountdownState = { endsAt: number } | { leftMs: number };

/** RF-04.3: alerta ao zerar, som e vibração configuráveis. */
export type TimerAlert = { vibrate: boolean; sound: boolean };

/** RF-04.1 por turno, RF-04.2 por jogador, RF-04.16 por time, RF-04.10 relógio de xadrez. */
export type TimerMode = 'turn' | 'player' | 'team' | 'chess';

/** RF-04.11: ordem dos jogadores (ou dos times, RF-04.16) nos modos por jogador e por time. */
export type PlayerOrder = 'list' | 'shuffle';

/** RF-04.12: tempo total e incremento (Fischer) de cada lado, em segundos. */
export type ChessTimeControl = { baseSeconds: number; incrementSeconds: number };

/** Configuração da tela Timer, salva na sessão. */
export type TimerSettings = {
  mode: TimerMode;
  /** Duração por turno (modo por turno) ou tempo de cada jogador ou time. */
  seconds: number;
  alert: TimerAlert;
  playerOrder: PlayerOrder;
  /** RF-04.11: ao passar a vez, o tempo de quem passou volta ao valor inicial. */
  resetOnPass: boolean;
  chess: ChessTimeControl;
};

export const MIN_CHESS_MINUTES = 1;
export const MAX_CHESS_MINUTES = 180;
export const MAX_CHESS_INCREMENT = 60;

/**
 * RF-04.12: ritmos mais jogados (bullet, blitz, rápido e clássico curto), no formato
 * "minutos | incremento em segundos".
 */
export const CHESS_PRESETS: readonly ChessTimeControl[] = [
  [1, 0],
  [2, 1],
  [3, 0],
  [3, 2],
  [5, 0],
  [5, 3],
  [10, 0],
  [10, 5],
  [15, 10],
  [30, 0],
].map(([minutes, increment]) => ({ baseSeconds: minutes * 60, incrementSeconds: increment }));

/** Ritmo como "3 | 2". */
export function formatTimeControl({ baseSeconds, incrementSeconds }: ChessTimeControl): string {
  return `${Math.round(baseSeconds / 60)} | ${incrementSeconds}`;
}

/** Passo do + e − dos minutos do relógio de xadrez: 1 até 10, 5 até 60, 15 depois. */
export function stepChessMinutes(minutes: number, direction: 1 | -1): number {
  const size = direction === 1 ? minutes : minutes - 1;
  const step = size < 10 ? 1 : size < 60 ? 5 : 15;
  return Math.min(MAX_CHESS_MINUTES, Math.max(MIN_CHESS_MINUTES, minutes + direction * step));
}

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  mode: 'turn',
  seconds: 60,
  alert: { vibrate: true, sound: true },
  playerOrder: 'list',
  resetOnPass: false,
  chess: { baseSeconds: 5 * 60, incrementSeconds: 0 },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Completa e corrige uma configuração salva. */
export function normalizeTimerSettings(
  saved: Partial<TimerSettings> | null | undefined,
): TimerSettings {
  const d = DEFAULT_TIMER_SETTINGS;
  const mode = saved?.mode;
  const minutes = (saved?.chess?.baseSeconds ?? d.chess.baseSeconds) / 60;
  return {
    mode: mode === 'player' || mode === 'team' || mode === 'chess' ? mode : 'turn',
    seconds: clamp(saved?.seconds ?? d.seconds, MIN_TIMER_SECONDS, MAX_TIMER_SECONDS),
    alert: { ...d.alert, ...saved?.alert },
    playerOrder: saved?.playerOrder === 'shuffle' ? 'shuffle' : 'list',
    resetOnPass: saved?.resetOnPass ?? d.resetOnPass,
    chess: {
      baseSeconds: clamp(minutes, MIN_CHESS_MINUTES, MAX_CHESS_MINUTES) * 60,
      incrementSeconds: clamp(
        saved?.chess?.incrementSeconds ?? d.chess.incrementSeconds,
        0,
        MAX_CHESS_INCREMENT,
      ),
    },
  };
}

/**
 * RF-04.6: timer por turno dentro da partida. Ao zerar, só avisa ou avisa e passa a
 * vez sozinho.
 */
export type MatchTimer = { seconds: number; onExpire: 'alert' | 'pass'; alert: TimerAlert };

// ---------------------------------------------------------------------------
// Tempo por jogador (RF-04.2, RF-04.7, RF-04.11) e por time (RF-04.16)

/**
 * Quem tem um relógio: um jogador ou, no modo por time (RF-04.16), um time. No time,
 * `id` é o índice do time no sorteio (para o nome e a cor, RF-05.14) e `members` são
 * os jogadores dele no momento em que o relógio começou.
 */
export type ClockParticipant = {
  id: number;
  name: string;
  members?: { id: number; name: string }[];
};

export type PlayerClock = {
  /** Jogadores ou, no modo por time, os times, na ordem da vez. */
  players: ClockParticipant[];
  /** Tempo restante de cada jogador, sem contar o trecho que está correndo. */
  remainingMs: number[];
  /** Índice do jogador da vez. */
  current: number;
  /** Desde quando o tempo do jogador da vez está correndo; null = pausado. */
  runningSince: number | null;
  /** Jogadores cujo tempo acabou e que já foram avisados (RF-04.7). */
  expired: number[];
  /** Já foi iniciado alguma vez (para a tela mostrar "Começar" ou "Retomar"). */
  started: boolean;
  /** Tempo inicial de cada jogador. */
  totalMs: number;
  /** RF-04.11: quem passa a vez volta ao tempo inicial. */
  resetOnPass: boolean;
  /** RF-04.16: o relógio é dos times do último sorteio. Ausente = por jogador. */
  kind?: 'team';
};

/** Relógio novo, pausado, com o mesmo tempo para todos, na ordem dada. */
export function createPlayerClock(
  players: readonly ClockParticipant[],
  seconds: number,
  resetOnPass = false,
): PlayerClock {
  return {
    players: players.map((p) =>
      p.members ? { id: p.id, name: p.name, members: p.members } : { id: p.id, name: p.name },
    ),
    remainingMs: players.map(() => seconds * 1000),
    current: 0,
    runningSince: null,
    expired: [],
    started: false,
    totalMs: seconds * 1000,
    resetOnPass,
  };
}

/**
 * RF-04.16: relógio novo com um tempo total por time, pausado. `teams` são os times
 * do último sorteio, na ordem do sorteio; times vazios ficam de fora, mas cada time
 * guarda o seu índice original (nome e cor iguais aos do sorteio).
 */
export function createTeamClock(
  teams: readonly (readonly { id: number; name: string }[])[],
  seconds: number,
  resetOnPass = false,
  order: (teams: ClockParticipant[]) => ClockParticipant[] = (list) => list,
): PlayerClock {
  const participants = teams.flatMap((members, index) =>
    members.length > 0
      ? [
          {
            id: index,
            name: teamName(index),
            members: members.map((m) => ({ id: m.id, name: m.name })),
          },
        ]
      : [],
  );
  return { ...createPlayerClock(order(participants), seconds, resetOnPass), kind: 'team' };
}

/** Times com pelo menos um jogador (o modo por time precisa de 2, RF-04.16). */
export function countFilledTeams(teams: readonly (readonly unknown[])[]): number {
  return teams.filter((team) => team.length > 0).length;
}

/** Tempo que falta para o jogador `index` agora. */
export function clockRemaining(clock: PlayerClock, index: number, now: number): number {
  const base = clock.remainingMs[index] ?? 0;
  if (index !== clock.current || clock.runningSince === null) return base;
  return Math.max(0, base - (now - clock.runningSince));
}

/** Guarda o tempo gasto pelo jogador da vez até agora. */
function commit(clock: PlayerClock, now: number): PlayerClock {
  if (clock.runningSince === null) return clock;
  const remainingMs = clock.remainingMs.map((ms, i) =>
    i === clock.current ? clockRemaining(clock, i, now) : ms,
  );
  return { ...clock, remainingMs, runningSince: now };
}

export function startClock(clock: PlayerClock, now: number): PlayerClock {
  if (clock.runningSince !== null || clock.players.length === 0) return clock;
  return { ...clock, runningSince: now, started: true };
}

/** RF-04.4: pausar. */
export function pauseClock(clock: PlayerClock, now: number): PlayerClock {
  if (clock.runningSince === null) return clock;
  return { ...commit(clock, now), runningSince: null };
}

/**
 * Passa a vez para o próximo jogador e deixa o relógio correndo. Quem ficou sem
 * tempo continua na roda: o app só avisa (RF-04.7). Com `resetOnPass`, quem passou
 * volta ao tempo inicial (RF-04.11).
 */
export function nextPlayer(clock: PlayerClock, now: number): PlayerClock {
  if (clock.players.length === 0) return clock;
  let committed = commit(clock, now);
  if (clock.resetOnPass) {
    committed = {
      ...committed,
      remainingMs: committed.remainingMs.map((ms, i) => (i === clock.current ? clock.totalMs : ms)),
      expired: committed.expired.filter((i) => i !== clock.current),
    };
  }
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
  clock: PlayerClock,
  now: number,
): { clock: PlayerClock; expired: number[] } {
  const expired = clock.players
    .map((_, i) => i)
    .filter((i) => !clock.expired.includes(i) && clockRemaining(clock, i, now) === 0);
  if (expired.length === 0) return { clock, expired };
  return { clock: { ...clock, expired: [...clock.expired, ...expired] }, expired };
}
