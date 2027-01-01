import {
  canSwapSecretOrder,
  confirmSecretOrder,
  confirmSecretOrderNumber,
  createSecretOrder,
  isSecretOrderRound,
  MAX_SECRET_ORDER_THEME_LENGTH,
  revealSecretOrderNumber,
  secretOrderHostReviewNumber,
  secretOrderWon,
  setSecretOrder,
  swapSecretOrder,
  type SecretOrderRound,
} from './ordem-secreta';
import { seededRandom } from './random';

const players = [
  { id: 7, name: 'Ana' },
  { id: 12, name: 'Bia' },
  { id: 42, name: 'Caio' },
];

function start(allowSwap = false) {
  const round = createSecretOrder(players, 'Ruídos, do mais baixo ao mais alto', seededRandom(8), {
    allowSwap,
  })!;
  return { ...round, players: round.players.map((p, i) => ({ ...p, number: [5, 40, 90][i] })) };
}

function dealt(allowSwap = false) {
  return players.reduce<SecretOrderRound>(
    (round, { id }) => confirmSecretOrderNumber(round, id),
    start(allowSwap),
  );
}

function finish(round: SecretOrderRound) {
  while (round.phase === 'revelar') round = revealSecretOrderNumber(round, round.revealed);
  return round;
}

test('ORD-01: sorteia todos os números sem repetir e guarda os participantes da rodada', () => {
  const roster = Array.from({ length: 100 }, (_, id) => ({ id, name: `Jogador ${id}` }));
  const round = createSecretOrder(roster, '  Um  tema  ', seededRandom(4))!;
  roster[0].name = 'Outro nome';
  expect(round.theme).toBe('Um tema');
  expect(round.allowSwap).toBe(false);
  expect(round.players[0].name).toBe('Jogador 0');
  const drawn = round.players.map((p) => p.number).sort((a, b) => a - b);
  expect(drawn).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  expect(createSecretOrder([...roster, { id: 101, name: 'A mais' }], 'Tema')).toBeNull();
});

test('ORD-01: exige tema e pelo menos três participantes distintos', () => {
  expect(createSecretOrder(players.slice(0, 2), 'Tema')).toBeNull();
  expect(createSecretOrder([players[0], players[0], players[1]], 'Tema')).toBeNull();
  expect(createSecretOrder(players, '  ')).toBeNull();
  expect(createSecretOrder(players, 'x'.repeat(MAX_SECRET_ORDER_THEME_LENGTH + 1))).toBeNull();
});

test('ORD-05.1: embaralha só a ordem inicial e guarda a escolha da rodada', () => {
  const regular = createSecretOrder(players, 'Tema', () => 0)!;
  const shuffled = createSecretOrder(players, 'Tema', () => 0, { shuffleOrder: true })!;
  expect(regular.order).toEqual([0, 1, 2]);
  expect(shuffled.order).toEqual([1, 2, 0]);
  expect(shuffled.players).toEqual(regular.players);
  expect(shuffled.shuffleOrder).toBe(true);
  expect(isSecretOrderRound(JSON.parse(JSON.stringify(shuffled)))).toBe(true);
  expect(isSecretOrderRound({ ...shuffled, shuffleOrder: 'true' })).toBe(false);
});

test('ORD-02: só confirma quem está com o celular e exige passar por todos', () => {
  const first = start();
  expect(confirmSecretOrder(first)).toBe(first);
  expect(confirmSecretOrderNumber(first, players[1].id)).toBe(first);
  const second = confirmSecretOrderNumber(first, players[0].id);
  expect(second.dealt).toBe(1);
  expect(confirmSecretOrderNumber(second, players[0].id)).toBe(second);
  expect(dealt().phase).toBe('ordenar');
});

test('ORD-05.3: só o host confirmado revê seu número na sala, até o resultado', () => {
  const initial: SecretOrderRound = { ...start(), online: { roomCode: 'ABCDE', seen: [] } };
  const hostId = players[0].id;
  expect(secretOrderHostReviewNumber(initial, hostId)).toBeUndefined();

  const guest = confirmSecretOrderNumber(initial, players[1].id);
  expect(secretOrderHostReviewNumber(guest, hostId)).toBeUndefined();
  const waiting = confirmSecretOrderNumber(guest, hostId);
  expect(secretOrderHostReviewNumber(waiting, hostId)).toBe(5);
  expect(secretOrderHostReviewNumber(waiting, players[2].id)).toBeUndefined();
  expect(secretOrderHostReviewNumber(waiting, undefined)).toBeUndefined();
  expect(secretOrderHostReviewNumber(waiting, 999)).toBeUndefined();

  const ordering = confirmSecretOrderNumber(waiting, players[2].id);
  const revealing = confirmSecretOrder(ordering);
  for (const round of [ordering, revealing, revealSecretOrderNumber(revealing, 0)]) {
    expect(secretOrderHostReviewNumber(round, hostId)).toBe(5);
    expect(secretOrderHostReviewNumber(round, undefined)).toBeUndefined();
  }
  expect(secretOrderHostReviewNumber(finish(revealing), hostId)).toBeUndefined();
  expect(secretOrderHostReviewNumber(dealt(), hostId)).toBeUndefined();
});

test('ORD-03: rejeita ordens inválidas e mantém a ordem depois de confirmar', () => {
  const round = dealt();
  for (const invalid of [
    [1, 2],
    [1, 1, 0],
    [0, 1, 3],
    [0, 1, 1.5],
  ]) {
    expect(setSecretOrder(round, invalid)).toBe(round);
  }
  const locked = confirmSecretOrder(setSecretOrder(round, [2, 0, 1]));
  expect(locked.order).toEqual([2, 0, 1]);
  expect(setSecretOrder(locked, [0, 1, 2])).toBe(locked);
});

test('ORD-03: a troca única só pode mover dois nomes ainda ocultos', () => {
  const locked = confirmSecretOrder(setSecretOrder(dealt(true), [0, 2, 1]));
  expect(canSwapSecretOrder(locked)).toBe(false);
  const first = revealSecretOrderNumber(locked, 0);
  expect(canSwapSecretOrder(first)).toBe(true);
  expect(revealSecretOrderNumber(first, 0)).toBe(first);
  expect(swapSecretOrder(first, 0, 1)).toBe(first);
  expect(swapSecretOrder(first, 1, 1)).toBe(first);
  expect(swapSecretOrder(first, 1, 3)).toBe(first);
  const swapped = swapSecretOrder(first, 1, 2);
  expect(swapped.order).toEqual([0, 1, 2]);
  expect(swapSecretOrder(swapped, 1, 2)).toBe(swapped);
  expect(canSwapSecretOrder(revealSecretOrderNumber(first, 1))).toBe(false);
  expect(secretOrderWon(finish(swapped))).toBe(true);
});

test('ORD-04: só decide o resultado na última revelação', () => {
  const wrong = confirmSecretOrder(setSecretOrder(dealt(), [2, 0, 1]));
  const penultimate = revealSecretOrderNumber(revealSecretOrderNumber(wrong, 0), 1);
  expect(secretOrderWon(penultimate)).toBeNull();
  const lost = revealSecretOrderNumber(penultimate, 2);
  expect(secretOrderWon(lost)).toBe(false);
  expect(revealSecretOrderNumber(lost, 2)).toBe(lost);
  expect(secretOrderWon(finish(confirmSecretOrder(dealt())))).toBe(true);
});

test('ORD-04: cópias de segurança só aceitam estados que podem ser retomados', () => {
  const distributing = start();
  const ordering = dealt();
  const revealing = confirmSecretOrder(ordering);
  const finished = finish(revealing);
  for (const round of [distributing, ordering, revealing, finished]) {
    expect(isSecretOrderRound(JSON.parse(JSON.stringify(round)))).toBe(true);
  }
  expect(isSecretOrderRound({ ...distributing, dealt: players.length })).toBe(false);
  expect(isSecretOrderRound({ ...ordering, order: [0, 1, 1] })).toBe(false);
  expect(isSecretOrderRound({ ...revealing, swapped: true })).toBe(false);
  expect(isSecretOrderRound({ ...finished, revealed: 1 })).toBe(false);
});

test('ORD-03.2: troca desligada ou ausente não pode alterar a ordem', () => {
  const first = revealSecretOrderNumber(confirmSecretOrder(dealt()), 0);
  const legacy = { ...first };
  delete legacy.allowSwap;
  for (const round of [first, legacy]) {
    expect(canSwapSecretOrder(round)).toBe(false);
    expect(swapSecretOrder(round, 1, 2)).toBe(round);
    expect(isSecretOrderRound(round)).toBe(true);
  }
});

test('ORD-04.2: valida a opção e mantém rodadas antigas que já fizeram uma troca', () => {
  const first = revealSecretOrderNumber(confirmSecretOrder(dealt(true)), 0);
  const swapped = swapSecretOrder(first, 1, 2);
  expect(swapped.swapped).toBe(true);
  const legacy = { ...swapped };
  delete legacy.allowSwap;
  expect(isSecretOrderRound(JSON.parse(JSON.stringify(legacy)))).toBe(true);
  expect(isSecretOrderRound(finish(legacy))).toBe(true);
  expect(canSwapSecretOrder(legacy)).toBe(false);
  for (const allowSwap of [true, false]) {
    expect(isSecretOrderRound({ ...first, allowSwap })).toBe(true);
  }
  for (const allowSwap of [null, 'true', 1, {}]) {
    expect(isSecretOrderRound({ ...first, allowSwap })).toBe(false);
  }
});
