import type { ImpostorGame } from './impostor';
import type { MatchState } from './match';
import type { Top5Phase } from './meu-top-5';
import {
  mapCounterEntries,
  mapDiceSelection,
  mapImpostorPlayers,
  mapMatchPlayers,
  mapWheelSource,
} from './session-transfer';

const to = (id: number) => id + 100;

/** Só os campos com ids: o resto passa como está. */
function match(unit: 'player' | 'team'): MatchState {
  const by = unit === 'player' ? ['p:1', 'p:2'] : ['t:0', 't:1'];
  const core = {
    config: {},
    turns: {
      unit,
      order: unit === 'player' ? [2, 1] : [1, 0],
      eliminated: unit === 'player' ? [1] : [0],
      members: unit === 'player' ? [] : [[1], [2]],
    },
    score: { competitors: by, rounds: [{ [by[0]]: 5 }], initial: { [by[1]]: 1 }, frozen: [by[1]] },
    status: 'finished',
    result: { winners: [by[0]], draw: false },
    dismissedVictory: [by[1]],
    departed: { 3: 'Caio' },
    teams: [[1], [2]],
    stop: {
      config: {},
      used: [],
      round: {
        letter: 'A',
        marks: [{ 1: 10, 2: 0 }],
        answers: { 1: ['Ana'] },
        pending: [2],
        stoppedBy: 1,
      },
    },
  };
  return { ...core, undo: { action: 'finish', previous: core } } as unknown as MatchState;
}

describe('ids da sessão no aparelho do novo host (RF-14.15)', () => {
  it('troca os jogadores da partida individual, inclusive no desfazer', () => {
    const mapped = mapMatchPlayers(match('player'), to);
    for (const state of [mapped, mapped.undo!.previous]) {
      expect(state.turns).toMatchObject({ order: [102, 101], eliminated: [101] });
      expect(state.score).toEqual({
        competitors: ['p:101', 'p:102'],
        rounds: [{ 'p:101': 5 }],
        initial: { 'p:102': 1 },
        frozen: ['p:102'],
      });
      expect(state.result!.winners).toEqual(['p:101']);
      expect(state.dismissedVictory).toEqual(['p:102']);
      expect(state.departed).toEqual({ 103: 'Caio' });
      expect(state.stop!.round).toEqual({
        letter: 'A',
        marks: [{ 101: 10, 102: 0 }],
        answers: { 101: ['Ana'] },
        pending: [102],
        stoppedBy: 101,
      });
    }
  });

  it('mantém os índices de time e troca só quem está neles', () => {
    const { turns, score, teams } = mapMatchPlayers(match('team'), to);
    expect(turns).toMatchObject({ order: [1, 0], eliminated: [0], members: [[101], [102]] });
    expect(score.competitors).toEqual(['t:0', 't:1']);
    expect(teams).toEqual([[101], [102]]);
  });

  it.each<[Top5Phase, Top5Phase]>([
    [
      { kind: 'writing', lists: { 1: ['a'], 2: ['b'] } },
      { kind: 'writing', lists: { 101: ['a'], 102: ['b'] } },
    ],
    [
      { kind: 'guessing', ranking: [1, 0], guesses: { 2: [0, 1] }, endsAt: 9 },
      { kind: 'guessing', ranking: [1, 0], guesses: { 102: [0, 1] }, endsAt: 9 },
    ],
    [
      { kind: 'reveal', ranking: [1, 0], guesses: { 2: [0, 1] }, points: { 1: 3, 2: 4 } },
      { kind: 'reveal', ranking: [1, 0], guesses: { 102: [0, 1] }, points: { 101: 3, 102: 4 } },
    ],
    [{ kind: 'skipped' }, { kind: 'skipped' }],
  ])('troca os jogadores do Meu top 5 (%j)', (phase, expected) => {
    const config = { theme: 'Comidas', seconds: 60, bonus: 'each' } as const;
    const top5 = {
      config,
      circle: [2, 1],
      deals: [{ playerId: 1, authorId: 2, items: ['a'] }],
      turn: 0,
      phase,
    };
    expect(mapMatchPlayers({ ...match('player'), top5 }, to).top5).toEqual({
      config,
      circle: [102, 101],
      deals: [{ playerId: 101, authorId: 102, items: ['a'] }],
      turn: 0,
      phase: expected,
    });
  });

  it('troca os papéis, votos e palpites do Impostor', () => {
    const game = {
      config: { masterId: 4 },
      participants: [1, 2, 3],
      word: { text: 'Praia', hint: '', authorId: null },
      impostors: [2],
      seen: [3, 1, 2],
      eliminated: [2],
      guessingId: 2,
      pendingGuess: { playerId: 2, text: 'mar' },
      starterId: 1,
      notice: { via: 'vote', playerId: 2, wasImpostor: true },
      result: { winner: 'impostors', reason: 'wordGuessed', guesserId: 2 },
      names: { 1: 'Ana' },
      ballots: { 1: 2 },
      previous: null,
    } as unknown as ImpostorGame;
    expect(mapImpostorPlayers({ ...game, previous: game }, to)).toMatchObject({
      config: { masterId: 104 },
      participants: [101, 102, 103],
      word: { authorId: null },
      impostors: [102],
      seen: [103, 101, 102],
      eliminated: [102],
      guessingId: 102,
      pendingGuess: { playerId: 102, text: 'mar' },
      starterId: 101,
      notice: { playerId: 102 },
      result: { guesserId: 102 },
      names: { 101: 'Ana' },
      ballots: { 101: 102 },
      previous: { participants: [101, 102, 103] },
    });
  });

  it('troca contadores, dados personalizados e listas da roleta', () => {
    expect(
      mapCounterEntries(
        [
          { id: 'p1', label: 'Ana', value: 3, playerId: 1 },
          { id: 't0', label: 'Time 1', value: 0, members: ['Ana', 'Zé'], memberIds: [1, null] },
        ],
        to,
      ),
    ).toEqual([
      { id: 'p101', label: 'Ana', value: 3, playerId: 101 },
      { id: 't0', label: 'Time 1', value: 0, members: ['Ana', 'Zé'], memberIds: [101, null] },
    ]);
    expect(mapDiceSelection({ d6: 2, 'custom:7': 1 }, to)).toEqual({ d6: 2, 'custom:107': 1 });
    expect(mapWheelSource('list:3', to)).toBe('list:103');
    expect(mapWheelSource('players', to)).toBe('players');
  });
});
