import { normalizarCodigo } from './online/protocolo';
import { shuffle, type Random } from './random';

export const SECRET_ORDER = 'Ordem Secreta';
export const MIN_SECRET_ORDER_PLAYERS = 3;
export const MAX_SECRET_ORDER_PLAYERS = 100;
export const MAX_SECRET_ORDER_THEME_LENGTH = 80;

export const SECRET_ORDER_THEMES = [
  'Coisas que cabem numa mochila, da menor à maior',
  'Sons da cidade, do mais discreto ao mais alto',
  'Tarefas domésticas, da mais rápida à mais demorada',
];

type Player = { id: number; name: string };

export type SecretOrderRound = {
  theme: string;
  players: (Player & { number: number })[];
  /** Posições na lista original de jogadores. */
  order: number[];
  phase: 'distribuir' | 'ordenar' | 'revelar' | 'fim';
  dealt: number;
  revealed: number;
  swapped: boolean;
  /** ORD-01.2: ausente em rodadas antigas, que seguem sem troca. */
  allowSwap?: boolean;
  /** ORD-05.1: guarda a escolha para sortear novamente ao repetir na sala. */
  shuffleOrder?: boolean;
  /** ORD-05: sala da rodada e quem já confirmou o número, em qualquer ordem. */
  online?: { roomCode: string; seen: number[] };
};

export function cleanSecretOrderTheme(theme: string): string {
  return theme.trim().replace(/\s+/g, ' ');
}

function validOrder(order: readonly number[], count: number): boolean {
  return (
    order.length === count &&
    new Set(order).size === count &&
    order.every((index) => Number.isInteger(index) && index >= 0 && index < count)
  );
}

/** ORD-01: sorteia um número diferente para cada jogador. */
export function createSecretOrder(
  players: readonly Player[],
  rawTheme: string,
  random: Random = Math.random,
  { allowSwap = false, shuffleOrder = false }: { allowSwap?: boolean; shuffleOrder?: boolean } = {},
): SecretOrderRound | null {
  const theme = cleanSecretOrderTheme(rawTheme);
  if (
    players.length < MIN_SECRET_ORDER_PLAYERS ||
    players.length > MAX_SECRET_ORDER_PLAYERS ||
    new Set(players.map(({ id }) => id)).size !== players.length ||
    !theme ||
    theme.length > MAX_SECRET_ORDER_THEME_LENGTH
  ) {
    return null;
  }
  const numbers = shuffle(
    Array.from({ length: MAX_SECRET_ORDER_PLAYERS }, (_, index) => index + 1),
    random,
  );
  const order = players.map((_, index) => index);
  return {
    theme,
    players: players.map(({ id, name }, index) => ({ id, name, number: numbers[index] })),
    order: shuffleOrder ? shuffle(order, random) : order,
    phase: 'distribuir',
    dealt: 0,
    revealed: 0,
    swapped: false,
    allowSwap,
    ...(shuffleOrder && { shuffleOrder }),
  };
}

export function pendingSecretOrderPlayers(round: SecretOrderRound): SecretOrderRound['players'] {
  if (round.phase !== 'distribuir') return [];
  const seen = round.online?.seen;
  return seen
    ? round.players.filter(({ id }) => !seen.includes(id))
    : round.players.slice(round.dealt);
}

/** ORD-05.3: somente o host da sala da rodada pode rever seu próprio número já confirmado. */
export function secretOrderHostReviewNumber(
  round: SecretOrderRound,
  hostId: number | undefined,
): number | undefined {
  if (hostId === undefined || round.phase === 'fim' || !round.online?.seen.includes(hostId)) {
    return undefined;
  }
  return round.players.find(({ id }) => id === hostId)?.number;
}

/** ORD-02: no passa e repassa, recebe a confirmação de quem está com o celular. */
export function confirmSecretOrderNumber(
  round: SecretOrderRound,
  playerId: number,
): SecretOrderRound {
  if (round.phase !== 'distribuir') return round;
  const online = round.online;
  if (online) {
    if (online.seen.includes(playerId) || !round.players.some(({ id }) => id === playerId)) {
      return round;
    }
  } else if (round.players[round.dealt].id !== playerId) {
    return round;
  }
  const dealt = round.dealt + 1;
  return {
    ...round,
    dealt,
    phase: dealt === round.players.length ? 'ordenar' : 'distribuir',
    ...(online && { online: { ...online, seen: [...online.seen, playerId] } }),
  };
}

/** ORD-03: a ordem precisa conter cada jogador exatamente uma vez. */
export function setSecretOrder(round: SecretOrderRound, order: number[]): SecretOrderRound {
  if (
    round.phase !== 'ordenar' ||
    !validOrder(order, round.players.length) ||
    order.every((index, position) => round.order[position] === index)
  ) {
    return round;
  }
  return { ...round, order: [...order] };
}

export function confirmSecretOrder(round: SecretOrderRound): SecretOrderRound {
  return round.phase === 'ordenar' ? { ...round, phase: 'revelar' } : round;
}

export function revealSecretOrderNumber(round: SecretOrderRound, step: number): SecretOrderRound {
  if (round.phase !== 'revelar' || round.revealed !== step) return round;
  const revealed = step + 1;
  return { ...round, revealed, phase: revealed === round.players.length ? 'fim' : 'revelar' };
}

export function canSwapSecretOrder(round: SecretOrderRound): boolean {
  return (
    round.allowSwap === true &&
    round.phase === 'revelar' &&
    !round.swapped &&
    round.revealed > 0 &&
    round.order.length - round.revealed >= 2
  );
}

/** ORD-03.2: com a opção ligada, permite uma troca entre dois nomes ainda ocultos. */
export function swapSecretOrder(
  round: SecretOrderRound,
  first: number,
  second: number,
): SecretOrderRound {
  if (
    !canSwapSecretOrder(round) ||
    !Number.isInteger(first) ||
    !Number.isInteger(second) ||
    first < round.revealed ||
    second < round.revealed ||
    first >= round.order.length ||
    second >= round.order.length ||
    first === second
  ) {
    return round;
  }
  const order = [...round.order];
  [order[first], order[second]] = [order[second], order[first]];
  return { ...round, order, swapped: true };
}

/** ORD-04: só há resultado depois de todos os números ficarem públicos. */
export function secretOrderWon(round: SecretOrderRound): boolean | null {
  if (round.phase !== 'fim') return null;
  return round.order.every(
    (index, position) =>
      position === 0 ||
      round.players[round.order[position - 1]].number < round.players[index].number,
  );
}

export function secretOrderResultLabel(won: boolean): string {
  return won ? 'O grupo venceu' : 'O grupo perdeu';
}

/** A cópia de segurança precisa guardar uma etapa que a tela consiga retomar. */
export function isSecretOrderRound(value: unknown): value is SecretOrderRound {
  if (typeof value !== 'object' || value === null) return false;
  const {
    theme,
    players,
    order,
    phase,
    dealt,
    revealed,
    swapped,
    online,
    allowSwap,
    shuffleOrder,
  } = value as Partial<SecretOrderRound>;
  if (
    typeof theme !== 'string' ||
    !cleanSecretOrderTheme(theme) ||
    theme.length > MAX_SECRET_ORDER_THEME_LENGTH ||
    !Array.isArray(players) ||
    players.length < MIN_SECRET_ORDER_PLAYERS ||
    players.length > MAX_SECRET_ORDER_PLAYERS ||
    !players.every(
      (player) =>
        player &&
        Number.isSafeInteger(player.id) &&
        typeof player.name === 'string' &&
        Number.isInteger(player.number) &&
        player.number >= 1 &&
        player.number <= MAX_SECRET_ORDER_PLAYERS,
    ) ||
    new Set(players.map(({ id }) => id)).size !== players.length ||
    new Set(players.map(({ number }) => number)).size !== players.length ||
    !Array.isArray(order) ||
    !validOrder(order, players.length) ||
    typeof dealt !== 'number' ||
    !Number.isInteger(dealt) ||
    typeof revealed !== 'number' ||
    !Number.isInteger(revealed) ||
    typeof swapped !== 'boolean' ||
    (allowSwap !== undefined && typeof allowSwap !== 'boolean') ||
    (shuffleOrder !== undefined && typeof shuffleOrder !== 'boolean')
  ) {
    return false;
  }
  if (online !== undefined) {
    if (!online || typeof online.roomCode !== 'string' || !Array.isArray(online.seen)) return false;
    const ids = new Set(players.map(({ id }) => id));
    if (
      normalizarCodigo(online.roomCode) !== online.roomCode ||
      online.seen.length !== dealt ||
      new Set(online.seen).size !== dealt ||
      !online.seen.every((id) => ids.has(id))
    )
      return false;
  }
  if (phase === 'distribuir') {
    return dealt >= 0 && dealt < players.length && revealed === 0 && !swapped;
  }
  if (dealt !== players.length) return false;
  if (phase === 'ordenar') return revealed === 0 && !swapped;
  if (phase === 'revelar') return revealed >= Number(swapped) && revealed < players.length;
  return phase === 'fim' && revealed === players.length;
}
