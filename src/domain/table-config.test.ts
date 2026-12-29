import {
  cardExample,
  validTable,
  createTable,
  settleTable,
  stepCounter,
  removeComponent,
  joinTable,
  tableWinners,
} from './table';

it('RF-21 · recusa nomes repetidos, limites inválidos e regras entre grupos diferentes', () => {
  const [lives, bet, input] = cardExample.components;
  for (const other of [
    { ...bet, name: ' VIDAS ' },
    { ...bet, id: 'c1' },
    { ...bet, step: 0 },
    { ...bet, initial: 100 },
    { ...bet, scope: 'table' },
  ]) {
    expect(validTable({ ...cardExample, components: [lives, other, input] })).toBe(false);
  }
  expect(validTable(removeComponent(cardExample, 'c3'))).toBe(true);
  expect(validTable({ ...cardExample, eliminate: 'c2' })).toBe(false);
});

it('RF-21 · uma alteração no contador não muda a configuração nem outra mesa', () => {
  const original = createTable(cardExample, [1, 2], 0);
  const changed = stepCounter(cardExample, original, 'c2', 'p:1', 1, 0);
  expect(original.values.c2['p:1']).toBe(0);
  expect(changed.values.c2['p:1']).toBe(1);
  expect(settleTable(cardExample, changed, 0, { c3: { 'p:1': 0 } })).toBeNull();
  expect(changed.rounds).toHaveLength(0);
});

it('RF-21 · limita a perda ao mínimo, registra o ajuste e restaura a aposta', () => {
  const table = {
    ...cardExample,
    components: cardExample.components.map((c) => (c.id === 'c1' ? { ...c, min: -2 } : c)),
  };
  const initial = createTable(table, [1, 2], 0);
  const bet = stepCounter(table, initial, 'c2', 'p:2', 1, 0);
  const closed = settleTable(table, bet, 0, { c3: { 'p:1': 9, 'p:2': 3 } })!;
  expect(closed.values).toEqual({ c1: { 'p:1': -2, 'p:2': 3 }, c2: { 'p:1': 0, 'p:2': 0 } });
  expect(closed.rounds[0].changes.c1).toEqual({ 'p:1': -7, 'p:2': -2 });
  expect(closed.rounds[0].values.c2['p:2']).toBe(1);
  expect(tableWinners(table, closed)).toEqual(['p:2']);
});

it('RF-21 · diferencia última eliminação individual e empate na rodada', () => {
  const table = { ...cardExample, eliminate: 'c1' };
  const initial = createTable(table, [1, 2], 0);
  expect(tableWinners(table, initial, true)).toBeNull();
  const one = settleTable(table, initial, 0, { c3: { 'p:1': 5, 'p:2': 0 } })!;
  expect(tableWinners(table, one, true)).toEqual(['p:2']);
  expect(tableWinners(table, { ...one, players: [1] }, true)).toBeNull();
  const none = settleTable(table, one, 0, { c3: { 'p:2': 5 } })!;
  expect(tableWinners(table, none, true)).toEqual([]);
  const tie = settleTable(table, initial, 0, { c3: { 'p:1': 5, 'p:2': 6 } })!;
  expect(tableWinners(table, tie, true)).toEqual(['p:1', 'p:2']);
});

it('RF-21 · inclui o novo jogador com saldo inicial e preserva a rodada fechada', () => {
  const initial = createTable(cardExample, [1, 2], 0);
  const closed = settleTable(cardExample, initial, 0, { c3: { 'p:1': 2, 'p:2': 0 } })!;
  const joined = joinTable(cardExample, closed, 3);
  expect(joined.players).toEqual([1, 2, 3]);
  expect(joined.values.c1).toEqual({ 'p:1': 3, 'p:2': 5, 'p:3': 5 });
  expect(joined.start.c2['p:3']).toBe(0);
  expect(joined.rounds).toBe(closed.rounds);
});
