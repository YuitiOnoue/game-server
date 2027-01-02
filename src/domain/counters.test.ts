import {
  adjustAll,
  adjustEntry,
  createEntries,
  entryLabel,
  MAX_COUNTER_VALUE,
  parseCounterValue,
  parseInitialValue,
  resetEntries,
  validateCounterName,
  validateNewCounterType,
} from './counters';

const players = [
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Bia' },
];

describe('contadores (RF-12)', () => {
  it('cria um contador por jogador com o valor inicial (RF-12.2, RF-12.3)', () => {
    expect(createEntries('player', 20, players, [])).toEqual([
      { id: 'p1', label: 'Ana', playerId: 1, value: 20 },
      { id: 'p2', label: 'Bia', playerId: 2, value: 20 },
    ]);
  });

  it('cria um contador por time do último sorteio, com os nomes do momento', () => {
    const teams = [[{ name: 'Ana' }], [{ name: 'Bia' }, { name: 'Caio' }]];
    expect(createEntries('team', 0, players, teams)).toEqual([
      { id: 't0', label: 'Time 1', members: ['Ana'], value: 0 },
      { id: 't1', label: 'Time 2', members: ['Bia', 'Caio'], value: 0 },
    ]);
  });

  it('ajusta um contador, todos de uma vez, e pode ficar negativo (RF-12.3, RF-12.4, RF-12.6)', () => {
    let entries = createEntries('player', 0, players, []);
    entries = adjustEntry(entries, 'p1', -1);
    expect(entries.map((e) => e.value)).toEqual([-1, 0]);
    entries = adjustAll(entries, 1);
    expect(entries.map((e) => e.value)).toEqual([0, 1]);
  });

  it('não passa dos limites', () => {
    const entries = createEntries('player', MAX_COUNTER_VALUE, players, []);
    expect(adjustAll(entries, 1).map((e) => e.value)).toEqual([
      MAX_COUNTER_VALUE,
      MAX_COUNTER_VALUE,
    ]);
  });

  it('zerar volta ao valor inicial (RF-12.5)', () => {
    const entries = adjustAll(createEntries('player', 3, players, []), 5);
    expect(resetEntries(entries, 3).map((e) => e.value)).toEqual([3, 3]);
  });

  it('mostra o nome atual do jogador, ou o nome guardado se ele saiu', () => {
    const [ana] = createEntries('player', 0, players, []);
    expect(entryLabel(ana, new Map([[1, 'Aninha']]))).toBe('Aninha');
    expect(entryLabel(ana, new Map())).toBe('Ana');
  });

  it('lê o valor inicial digitado', () => {
    expect(parseInitialValue('')).toBe(0);
    expect(parseInitialValue(' -3 ')).toBe(-3);
    expect(parseInitialValue('20')).toBe(20);
    expect(parseInitialValue('2,5')).toBeNull();
    expect(parseInitialValue('-')).toBeNull();
    expect(parseInitialValue('99999')).toBeNull();
  });

  it('não aceita vazio ao digitar o valor de um contador (RF-12.11)', () => {
    expect(parseCounterValue(' ')).toBeNull();
    expect(parseCounterValue('-75')).toBe(-75);
  });

  it('valida nome e escopo (RF-12.2, RF-12.9)', () => {
    expect(validateCounterName('  ', [])).toBe('nameEmpty');
    expect(validateCounterName('vidas', ['Vidas'])).toBe('nameDuplicate');
    expect(validateCounterName('Moedas', ['Vidas'])).toBeNull();
    const counts = { players: 2, teams: 0 };
    expect(
      validateNewCounterType({ name: 'Vidas', initialText: 'x', scope: 'player' }, [], counts),
    ).toBe('initialInvalid');
    expect(
      validateNewCounterType({ name: 'Vidas', initialText: '3', scope: 'team' }, [], counts),
    ).toBe('noTeams');
    expect(
      validateNewCounterType({ name: 'Vidas', initialText: '3', scope: 'player' }, [], counts),
    ).toBeNull();
  });
});
