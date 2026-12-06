import {
  externalHistoryEntry,
  filterHistory,
  fodinhaHistoryEntry,
  historyGames,
  sortHistory,
  type HistoryEntry,
} from './history';

const origin = (id: number, at = new Date(2026, 11, 6, 20, 0)) => ({
  id,
  sessionId: 1,
  sessionName: 'Noite',
  at,
});

describe('fodinhaHistoryEntry (RF-09.4)', () => {
  it('quem tem mais vidas vence; empatados dividem a posição', () => {
    const entry = fodinhaHistoryEntry(origin(1), {
      rounds: 4,
      lives: [
        { playerId: 2, name: 'Bia', lives: 2 },
        { playerId: 1, name: 'Ana', lives: 1 },
        { playerId: 3, name: 'Caio', lives: 1 },
        { playerId: 4, name: 'Davi', lives: -1 },
      ],
    });
    expect(entry.result).toBe('Bia venceu');
    expect(entry.details).toEqual([
      '1º Bia (2 vidas) · 2º Ana (1 vida) · 2º Caio (1 vida) · 4º Davi (-1 vida)',
      '4 rodadas',
    ]);
    expect(entry.participants).toEqual(['Ana', 'Bia', 'Caio', 'Davi']);
  });

  it('empate no topo', () => {
    const entry = fodinhaHistoryEntry(origin(1), {
      rounds: 0,
      lives: [
        { playerId: 1, name: 'Ana', lives: 3 },
        { playerId: 2, name: 'Bia', lives: 3 },
      ],
    });
    expect(entry.result).toBe('Empate: Ana e Bia');
    expect(entry.details[1]).toBe('0 rodadas');
  });
});

it('externalHistoryEntry lista os times e o vencedor (RF-02.10)', () => {
  const entry = externalHistoryEntry(origin(5), {
    gameName: null,
    winnerTeam: null,
    teams: [[{ playerId: 1, name: 'Ana' }], [], [{ playerId: 2, name: 'Bia' }]],
  });
  expect(entry).toMatchObject({
    key: 'external-5',
    game: 'Jogo fora do app',
    result: 'Empate',
    details: ['Time 1: Ana', 'Time 3: Bia'],
    participants: ['Ana', 'Bia'],
  });
});

describe('ordem e filtro (RF-09.3)', () => {
  const entry = (key: string, game: string, day: number): HistoryEntry => ({
    key,
    kind: 'match',
    sessionId: 1,
    sessionName: 'Noite',
    at: new Date(2026, 11, day),
    game,
    result: '',
    details: [],
    participants: [],
  });
  const list = [entry('a', 'Uno', 1), entry('b', 'Impostor', 3), entry('c', 'Uno', 2)];

  it('mais recente primeiro', () => {
    expect(sortHistory(list).map((e) => e.key)).toEqual(['b', 'c', 'a']);
  });

  it('jogos em ordem alfabética, sem repetir', () => {
    expect(historyGames(list)).toEqual(['Impostor', 'Uno']);
  });

  it('filtra pelo jogo; null mostra todos', () => {
    expect(filterHistory(list, 'Uno').map((e) => e.key)).toEqual(['a', 'c']);
    expect(filterHistory(list, null)).toHaveLength(3);
  });
});
