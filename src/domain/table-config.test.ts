import {
  cardExample,
  validTable,
  createTable,
  settleTable,
  stepCounter,
  removeComponent,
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
