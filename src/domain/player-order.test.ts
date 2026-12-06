import { applyAction, createMatch, type MatchState } from './match';
import { placementByPlayer, sortPlayers } from './player-order';
import { DEFAULT_SCORING } from './scoring';
import { DEFAULT_TURN_RULES } from './turns';

const players = [
  { id: 3, name: 'Caio' },
  { id: 1, name: 'ana' },
  { id: 4, name: 'Álvaro' },
  { id: 2, name: 'Bia' },
];

function finished(by: 'player' | 'team', teams: number[][], points: Record<string, number>) {
  const created = createMatch({
    config: {
      turnUnit: by === 'team' ? 'team' : 'player',
      rules: DEFAULT_TURN_RULES,
      scoring: { ...DEFAULT_SCORING, by },
    },
    players: [1, 2, 3],
    teams,
  });
  if (!created.ok) throw new Error(created.error);
  let state: MatchState = created.match;
  for (const [key, value] of Object.entries(points))
    state = applyAction(state, { type: 'setRoundPoints', key, value });
  return applyAction(state, { type: 'finish' });
}

describe('ordenar jogadores (RF-01.12)', () => {
  it('alfabética ignora maiúsculas e acentos', () => {
    expect(sortPlayers(players, 'alphabetical')).toEqual([4, 1, 2, 3]);
  });

  it('por cadastro volta à ordem em que entraram', () => {
    expect(sortPlayers(players, 'added')).toEqual([1, 2, 3, 4]);
  });

  it('aleatória embaralha com o sorteio informado', () => {
    const order = sortPlayers(players, 'random', { random: () => 0 });
    expect([...order].sort()).toEqual([1, 2, 3, 4]);
    expect(order).not.toEqual(players.map((p) => p.id));
  });

  it('por colocação: empatados mantêm a ordem atual e quem não jogou vai para o fim', () => {
    const state = finished('player', [], { 'p:1': 5, 'p:2': 9, 'p:3': 5 });
    const placement = placementByPlayer(state);
    expect([...placement]).toEqual([
      [2, 1],
      [1, 2],
      [3, 2],
    ]);
    // Ordem atual: Caio (3), Ana (1), Álvaro (4, não jogou), Bia (2).
    expect(sortPlayers(players, 'placement', { placement })).toEqual([2, 3, 1, 4]);
  });

  it('numa partida por time, cada jogador fica com a posição do time', () => {
    const state = finished('team', [[1, 3], [2]], { 't:0': 2, 't:1': 7 });
    expect([...placementByPlayer(state)].sort()).toEqual([
      [1, 2],
      [2, 1],
      [3, 2],
    ]);
  });
});
